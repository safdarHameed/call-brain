"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAvailablePhoneNumbers,
  useBuyPhoneNumber,
} from "@/hooks/api/usePhoneNumbers";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import {
  AvailablePhoneNumber,
  AvailablePhoneNumbersParams,
} from "@/types/phoneNumbers";
import {
  Phone,
  Loader2,
  Search,
  ShoppingCart,
  MessageSquare,
  Mic,
  Image,
  MapPin,
} from "lucide-react";

interface BrowseNumbersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPurchaseSuccess?: () => void;
}

export function BrowseNumbersDialog({
  open,
  onOpenChange,
  onPurchaseSuccess,
}: BrowseNumbersDialogProps) {
  const { success, error: showError } = useToastContext();
  const buyMutation = useBuyPhoneNumber();

  const [searchParams, setSearchParams] = useState<AvailablePhoneNumbersParams>(
    {
      countryCode: "US",
      numberType: "local",
      limit: 10,
    }
  );
  const [buyingPhoneNumber, setBuyingPhoneNumber] = useState<string | null>(
    null
  );
  const [selectedNumber, setSelectedNumber] = useState<string | null>(null);

  const {
    data: availableData,
    isLoading,
    refetch,
    isFetching,
  } = useAvailablePhoneNumbers(searchParams);

  const availableNumbers = availableData?.data?.phoneNumbers || [];

  const handleSearch = () => {
    refetch();
  };

  const handleBuyNumber = async (phoneNumber: AvailablePhoneNumber) => {
    try {
      setBuyingPhoneNumber(phoneNumber.phoneNumber);
      await buyMutation.mutateAsync({
        phoneNumber: phoneNumber.phoneNumber,
      });
      success(
        `Phone number ${phoneNumber.friendlyName} purchased successfully`
      );
      // Refresh the search to remove the purchased number
      refetch();
      // Close this dialog and open import dialog
      onOpenChange(false);
      // Call the callback to open import dialog
      if (onPurchaseSuccess) {
        // Small delay to ensure dialog closes smoothly
        setTimeout(() => {
          onPurchaseSuccess();
        }, 300);
      }
    } catch (err: any) {
      const errorMessage = handleApiError(
        err,
        "Failed to purchase phone number"
      );
      showError(errorMessage);
    } finally {
      setBuyingPhoneNumber(null);
    }
  };

  const getCapabilityIcon = (capability: string, enabled: boolean) => {
    const iconClass = enabled ? "text-green-500" : "text-gray-300";
    switch (capability) {
      case "voice":
        return <Mic className={`h-4 w-4 ${iconClass}`} />;
      case "sms":
        return <MessageSquare className={`h-4 w-4 ${iconClass}`} />;
      case "mms":
        return <Image className={`h-4 w-4 ${iconClass}`} />;
      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl p-0 flex flex-col max-h-[90vh]">
        <div className="p-6 pb-0 sticky top-0 z-10 bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold mb-2">
              Buy a Number
            </DialogTitle>
          </DialogHeader>
          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row md:items-center gap-4 mb-4">
            <div className="flex flex-1 gap-2">
              {/* Country Filter */}
              <Select
                value={searchParams.countryCode}
                onValueChange={(value) =>
                  setSearchParams((prev) => ({ ...prev, countryCode: value }))
                }
              >
                <SelectTrigger className="min-w-[180px]">
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="US">🇺🇸 United States (+1)</SelectItem>
                  <SelectItem value="CA">🇨🇦 Canada (+1)</SelectItem>
                  <SelectItem value="GB">🇬🇧 United Kingdom (+44)</SelectItem>
                  <SelectItem value="AU">🇦🇺 Australia (+61)</SelectItem>
                </SelectContent>
              </Select>
              {/* Number Type Filter */}
              <Select
                value={searchParams.numberType}
                onValueChange={(value: "local" | "tollFree") =>
                  setSearchParams((prev) => ({ ...prev, numberType: value }))
                }
              >
                <SelectTrigger className="min-w-[120px]">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">Local</SelectItem>
                  <SelectItem value="tollFree">Toll-Free</SelectItem>
                </SelectContent>
              </Select>
              {/* Results Limit Filter */}
              <Select
                value={searchParams.limit?.toString()}
                onValueChange={(value) =>
                  setSearchParams((prev) => ({
                    ...prev,
                    limit: parseInt(value),
                  }))
                }
              >
                <SelectTrigger className="min-w-[110px]">
                  <SelectValue placeholder="Select limit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5 numbers</SelectItem>
                  <SelectItem value="10">10 numbers</SelectItem>
                  <SelectItem value="20">20 numbers</SelectItem>
                  <SelectItem value="50">50 numbers</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleSearch}
              disabled={isFetching}
              className="h-10 px-6 font-semibold"
            >
              {isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Search"
              )}
            </Button>
          </div>
        </div>
        {/* Table Results - scrollable area */}
        <div className="flex-1 overflow-y-auto px-6 pb-2">
          {isLoading || isFetching ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
              <span className="ml-2 text-gray-600">
                Searching for available numbers...
              </span>
            </div>
          ) : availableNumbers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Phone className="w-10 h-10 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                No numbers found
              </h3>
              <p className="text-gray-600 text-center mb-6 max-w-md">
                No phone numbers are available with your current search
                criteria. Try adjusting your filters.
              </p>
              <Button variant="outline" onClick={handleSearch}>
                <Search className="h-4 w-4 mr-2" />
                Refresh Results
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold"> </th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Numbers
                    </th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Capabilities
                    </th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Monthly Price
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {availableNumbers.map((phoneNumber) => (
                    <tr
                      key={phoneNumber.phoneNumber}
                      className={`hover:bg-primary-50 transition-colors ${
                        selectedNumber === phoneNumber.phoneNumber
                          ? "bg-primary-50"
                          : ""
                      }`}
                    >
                      <td className="px-4 py-2 align-middle">
                        <input
                          type="radio"
                          name="selectedNumber"
                          checked={selectedNumber === phoneNumber.phoneNumber}
                          onChange={() =>
                            setSelectedNumber(phoneNumber.phoneNumber)
                          }
                          className="accent-primary-500 w-4 h-4"
                        />
                      </td>
                      <td className="px-4 py-2 align-middle">
                        <div className="font-semibold text-gray-900">
                          {phoneNumber.friendlyName}
                        </div>
                        <div className="text-xs text-gray-700">
                          {phoneNumber.phoneNumber}
                        </div>
                        <div className="text-xs text-gray-500">
                          {phoneNumber.locality}, {phoneNumber.region}
                        </div>
                      </td>
                      <td className="px-4 py-2 align-middle">
                        <div className="flex gap-2">
                          {/* Voice */}
                          {getCapabilityIcon(
                            "voice",
                            phoneNumber.capabilities.voice
                          )}
                          {/* SMS */}
                          {getCapabilityIcon(
                            "sms",
                            phoneNumber.capabilities.sms
                          )}
                          {/* MMS */}
                          {getCapabilityIcon(
                            "mms",
                            phoneNumber.capabilities.mms
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2 align-middle font-medium">
                        {phoneNumber.price && phoneNumber.currency
                          ? `$${phoneNumber.price} ${phoneNumber.currency}`
                          : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t bg-gray-50 rounded-b-xl  bottom-0 z-10">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              const selected = availableNumbers.find(
                (n) => n.phoneNumber === selectedNumber
              );
              if (selected) await handleBuyNumber(selected);
            }}
            disabled={!selectedNumber || buyingPhoneNumber !== null}
            className="font-semibold px-8"
          >
            {buyingPhoneNumber ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Purchasing...
              </>
            ) : (
              "Buy"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
