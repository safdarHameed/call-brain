import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useGhlInstalledLocations,
  GhlInstalledLocation,
} from "@/hooks/api/useGhl";
import { MapPin, Building2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface GhlLocationCardProps {
  selectedLocationId?: string;
  onLocationSelect?: (location: GhlInstalledLocation) => void;
  className?: string;
}

export function GhlLocationCard({
  selectedLocationId,
  onLocationSelect,
  className,
}: GhlLocationCardProps) {
  const { data, isLoading, error, refetch } = useGhlInstalledLocations();

  const locations = data?.data?.installedLocations || [];
  const newLocations = data?.data?.newLocations || [];

  if (error) {
    return (
      <div
        className={cn(
          "rounded-lg border border-red-200 bg-red-50 p-4",
          className
        )}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-red-800">GHL Locations</h3>
            <p className="text-xs text-red-600 mt-1">
              {error.message || "Failed to load locations"}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="h-8 w-8 p-0"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        className={cn(
          "rounded-lg border border-gray-200 bg-gray-50 p-4",
          className
        )}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-gray-700">GHL Locations</h3>
            <p className="text-xs text-gray-500 mt-1">Loading locations...</p>
          </div>
          <RefreshCw className="h-4 w-4 animate-spin text-gray-400" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-gray-700">Sub-Account</h3>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="h-8 w-8 p-0"
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {newLocations.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-medium text-blue-600">
            New Locations ({newLocations.length})
          </div>
          {newLocations.map((location) => (
            <div
              key={location._id}
              className={cn(
                "flex items-center space-x-3 rounded-lg border p-3 cursor-pointer transition-colors",
                selectedLocationId === location._id
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 bg-white hover:bg-gray-50"
              )}
              onClick={() => onLocationSelect?.(location)}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100">
                <Building2 className="h-4 w-4 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {location.name}
                  </p>
                  <Badge variant="secondary" className="text-xs">
                    New
                  </Badge>
                </div>
                <p className="text-xs text-gray-500 truncate">
                  {location.address}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {locations.length > 0 && (
        <div className="space-y-2">
          {newLocations.length > 0 && (
            <div className="text-xs font-medium text-gray-600">
              Existing Locations
            </div>
          )}
          {locations.map((location) => (
            <div
              key={location._id}
              className={cn(
                "flex items-center space-x-3 rounded-lg border p-3 cursor-pointer transition-colors",
                selectedLocationId === location._id
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 bg-white hover:bg-gray-50"
              )}
              onClick={() => onLocationSelect?.(location)}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100">
                <MapPin className="h-4 w-4 text-gray-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {location.name}
                </p>
                <p className="text-xs text-gray-500 truncate">
                  {location.address}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {locations.length === 0 && newLocations.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-center">
          <Building2 className="h-8 w-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-600">No GHL locations found</p>
          <p className="text-xs text-gray-500 mt-1">
            Please install the GHL app first
          </p>
        </div>
      )}

      {data?.data && (
        <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t">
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
