import React, { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useGhlInstalledLocations,
  useGhlInstall,
  GhlInstalledLocation,
} from "@/hooks/api/useGhl";
import {
  RefreshCw,
  MapPin,
  Building2,
  Download,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  isGhlTokenExpiredError,
  isGhlNotInstalledError,
} from "@/utils/errorHandler";

interface GhlLocationSelectorProps {
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  showRefreshButton?: boolean;
  onRefresh?: () => void;
  disabled?: boolean;
  excludedLocationIds?: string[]; // Location IDs that are already assigned to other clients
}

export function GhlLocationSelector({
  value,
  onValueChange,
  placeholder = "Select GHL Location",
  className,
  showRefreshButton = true,
  onRefresh,
  disabled = false,
  excludedLocationIds = [],
}: GhlLocationSelectorProps) {
  const { data, isLoading, error, refetch } = useGhlInstalledLocations();
  const ghlInstall = useGhlInstall(
    `${
      typeof window !== "undefined" ? window.location.origin : ""
    }/agency/clients`
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refetch();
      onRefresh?.();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleInstall = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent dropdown from closing
    try {
      await ghlInstall.mutateAsync();
    } catch (err) {
      console.error("Failed to install GHL:", err);
    }
  };

  const locations = data?.data?.installedLocations || [];
  const newLocations = data?.data?.newLocations || [];

  if (error) {
    // Check if it's a GHL token expired error
    const isTokenExpired = isGhlTokenExpiredError(error);
    // Check if it's a GHL not installed error
    const isNotInstalled = isGhlNotInstalledError(error);

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-gray-700">
            GHL Location
          </label>
          {showRefreshButton && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="h-8 w-8 p-0"
            >
              <RefreshCw
                className={cn("h-4 w-4", isRefreshing && "animate-spin")}
              />
            </Button>
          )}
        </div>
        <div
          className={cn(
            "rounded-md border p-3",
            isTokenExpired || isNotInstalled
              ? "border-orange-200 bg-orange-50"
              : "border-red-200 bg-red-50"
          )}
        >
          <div className="flex items-start space-x-2">
            <AlertTriangle
              className={cn(
                "h-4 w-4 mt-0.5",
                isTokenExpired || isNotInstalled
                  ? "text-orange-500"
                  : "text-red-500"
              )}
            />
            <div className="flex-1">
              <p
                className={cn(
                  "text-sm font-medium",
                  isTokenExpired || isNotInstalled
                    ? "text-orange-700"
                    : "text-red-600"
                )}
              >
                {isTokenExpired
                  ? "Please Reinstall The App On Agency"
                  : isNotInstalled
                  ? "GHL App Not Installed"
                  : "Failed to load GHL locations"}
              </p>
              <p
                className={cn(
                  "text-xs mt-1",
                  isTokenExpired || isNotInstalled
                    ? "text-orange-600"
                    : "text-red-500"
                )}
              >
                {isTokenExpired
                  ? "Your GHL integration token has expired. Please reinstall the app to continue using GHL features."
                  : isNotInstalled
                  ? "GHL app not installed at company level. Please install the app first to access GHL locations."
                  : error.message ||
                    "An error occurred while loading locations"}
              </p>
              <div className="flex items-center space-x-2 mt-3">
                {isTokenExpired || isNotInstalled ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleInstall}
                    disabled={ghlInstall.isPending}
                    className="h-8 px-3 text-xs bg-orange-100 border-orange-200 text-orange-700 hover:bg-orange-200"
                  >
                    <Download className="h-3 w-3 mr-1" />
                    {isTokenExpired ? "Reinstall App" : "Install App"}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRefresh}
                    className="h-8 px-3 text-xs"
                  >
                    Retry
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700">
          GHL Location
        </label>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleInstall}
            disabled={ghlInstall.isPending}
            className="h-8 px-3 text-xs"
          >
            <Download className="h-4 w-4 mr-1" />
            Install
          </Button>
          {showRefreshButton && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing || isLoading}
              className="h-8 w-8 p-0"
            >
              <RefreshCw
                className={cn("h-4 w-4", isRefreshing && "animate-spin")}
              />
            </Button>
          )}
        </div>
      </div>

      <Select
        value={value}
        onValueChange={onValueChange}
        disabled={disabled || isLoading}
      >
        <SelectTrigger className="w-full">
          <SelectValue
            placeholder={isLoading ? "Loading locations..." : placeholder}
          />
        </SelectTrigger>
        <SelectContent>
          {locations.length === 0 && newLocations.length === 0 && !isLoading ? (
            <div className="p-4 text-center text-sm text-gray-500">
              No GHL locations found. Please install the GHL app first.
            </div>
          ) : (
            <>
              {newLocations.length > 0 && (
                <>
                  <div className="px-2 py-1.5 text-xs font-semibold text-orange-600">
                    Available for Setup ({newLocations.length})
                  </div>
                  {newLocations.map((location) => (
                    <div key={location._id} className="relative">
                      <SelectItem value={location._id} disabled>
                        <div className="flex items-center space-x-2 w-full">
                          <Building2 className="h-4 w-4 text-blue-500" />
                          <div className="flex flex-col flex-1">
                            <span className="font-medium">{location.name}</span>
                            <span className="text-xs text-gray-500">
                              {location.address}
                            </span>
                          </div>
                          <Badge variant="destructive" className="mr-2">
                            Need Reinstallation
                          </Badge>
                        </div>
                      </SelectItem>
                      <Button
                        size="sm"
                        variant="outline"
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 px-2 text-xs"
                        onClick={handleInstall}
                        disabled={ghlInstall.isPending}
                      >
                        <Download className="h-3 w-3 mr-1" />
                        Install
                      </Button>
                    </div>
                  ))}
                  {locations.length > 0 && (
                    <div className="mx-2 my-1 h-px bg-gray-200" />
                  )}
                </>
              )}

              {locations.map((location) => {
                const isExcluded = excludedLocationIds.includes(location._id);
                return (
                  <SelectItem
                    key={location._id}
                    value={location._id}
                    disabled={isExcluded}
                    className={isExcluded ? "opacity-50 cursor-not-allowed" : ""}
                  >
                    <div className="flex items-center space-x-2 w-full">
                      <MapPin
                        className={cn(
                          "h-4 w-4",
                          isExcluded ? "text-gray-400" : "text-gray-500"
                        )}
                      />
                      <div className="flex flex-col flex-1">
                        <span
                          className={cn(
                            "font-medium",
                            isExcluded && "text-gray-400"
                          )}
                        >
                          {location.name}
                        </span>
                        <span
                          className={cn(
                            "text-xs",
                            isExcluded ? "text-gray-400" : "text-gray-500"
                          )}
                        >
                          {location.address}
                        </span>
                      </div>
                      {isExcluded && (
                        <Badge
                          variant="outline"
                          className="text-xs bg-gray-100 text-gray-500 border-gray-300"
                        >
                          Already assigned
                        </Badge>
                      )}
                    </div>
                  </SelectItem>
                );
              })}
            </>
          )}
        </SelectContent>
      </Select>

      {data?.data && (
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{data.data.totalCount} total locations</span>
          {data.data.installToFutureLocations && (
            <Badge variant="outline" className="text-xs">
              Auto-install enabled
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
