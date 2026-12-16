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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  useOwnedPhoneNumbers,
  useRegisterPhoneNumber,
  useRegisteredPhoneNumbers,
} from "@/hooks/api/usePhoneNumbers";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { OwnedPhoneNumber } from "@/types/phoneNumbers";
import { PROVIDER_DISPLAY_NAMES } from "@/constants/providers";
import {
  Phone,
  Loader2,
  CheckCircle,
  AlertTriangle,
  MessageSquare,
  Mic,
  Image,
} from "lucide-react";

interface RegisterPhoneNumberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RegisterPhoneNumberDialog({
  open,
  onOpenChange,
}: RegisterPhoneNumberDialogProps) {
  const { data: ownedData, isLoading: isLoadingOwned } = useOwnedPhoneNumbers();
  const { data: registeredData, isLoading: isLoadingRegistered } =
    useRegisteredPhoneNumbers();
  const registerMutation = useRegisterPhoneNumber();
  const { success, error: showError } = useToastContext();
  const [registeringPhoneId, setRegisteringPhoneId] = useState<string | null>(
    null
  );
  const [selectedPhoneSid, setSelectedPhoneSid] = useState<string | null>(null);

  const ownedNumbers = ownedData?.data?.phoneNumbers || [];
  const registeredNumbers = registeredData?.data?.phoneNumbers || [];
  const isLoading = isLoadingOwned || isLoadingRegistered;

  // Filter out already imported numbers
  const unregisteredNumbers = ownedNumbers.filter(
    (owned) =>
      !registeredNumbers.some(
        (registered) => registered.phoneNumberSid === owned.phoneNumberSid
      )
  );

  // Get registered phone number SIDs for checking
  const registeredSids = new Set(
    registeredNumbers.map((r) => r.phoneNumberSid)
  );

  const handleRegisterNumber = async (phoneNumber: OwnedPhoneNumber) => {
    try {
      setRegisteringPhoneId(phoneNumber.phoneNumberSid);
      const response = await registerMutation.mutateAsync({
        phoneNumberSid: phoneNumber.phoneNumberSid,
      });
      success(
        `Phone number ${
          phoneNumber.friendlyName
        } registered successfully with ${
          PROVIDER_DISPLAY_NAMES[
            response.data.provider as keyof typeof PROVIDER_DISPLAY_NAMES
          ]
        }`
      );
      onOpenChange(false);
    } catch (err: any) {
      const errorMessage = handleApiError(
        err,
        "Failed to register phone number"
      );
      showError(errorMessage);
    } finally {
      setRegisteringPhoneId(null);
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
            <DialogTitle className="text-xl font-semibold mb-2 flex items-center gap-2">
              <Phone className="h-5 w-5" />
              Import Phone Number
            </DialogTitle>
            <DialogDescription>
              Import your Twilio phone numbers into the platform to start using
              them with your AI agents.
            </DialogDescription>
          </DialogHeader>
        </div>
        {/* Table Results - scrollable area */}
        <div className="flex-1 overflow-y-auto px-6 pb-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
              <span className="ml-2 text-gray-600">
                Loading owned phone numbers...
              </span>
            </div>
          ) : unregisteredNumbers.length === 0 && ownedNumbers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Phone className="w-10 h-10 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                No phone numbers found
              </h3>
              <p className="text-gray-600 text-center mb-6 max-w-md">
                You don't have any phone numbers in your Twilio account.
                Purchase phone numbers from Twilio first.
              </p>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </div>
          ) : unregisteredNumbers.length === 0 && ownedNumbers.length > 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <CheckCircle className="w-10 h-10 text-green-500 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                All numbers imported
              </h3>
              <p className="text-gray-600 text-center mb-6 max-w-md">
                All your Twilio phone numbers have been imported. Purchase new
                numbers to import them.
              </p>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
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
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ownedNumbers.map((phoneNumber) => {
                    const isImported = registeredSids.has(
                      phoneNumber.phoneNumberSid
                    );
                    return (
                      <tr
                        key={phoneNumber.phoneNumberSid}
                        className={`hover:bg-primary-50 transition-colors ${
                          selectedPhoneSid === phoneNumber.phoneNumberSid
                            ? "bg-primary-50"
                            : ""
                        }`}
                      >
                        <td className="px-4 py-2 align-middle">
                          <input
                            type="radio"
                            name="selectedPhoneSid"
                            checked={
                              selectedPhoneSid === phoneNumber.phoneNumberSid
                            }
                            onChange={() =>
                              setSelectedPhoneSid(phoneNumber.phoneNumberSid)
                            }
                            disabled={isImported}
                            className="accent-primary-500 w-4 h-4 disabled:opacity-50 disabled:cursor-not-allowed"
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
                            {phoneNumber.countryCode}
                          </div>
                        </td>
                        <td className="px-4 py-2 align-middle">
                          <div className="flex gap-2">
                            {getCapabilityIcon(
                              "voice",
                              phoneNumber.capabilities.voice
                            )}
                            {getCapabilityIcon(
                              "sms",
                              phoneNumber.capabilities.sms
                            )}
                            {getCapabilityIcon(
                              "mms",
                              phoneNumber.capabilities.mms
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2 align-middle">
                          {isImported ? (
                            <Badge className="bg-green-100 text-green-800 border-green-200">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Imported
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-gray-600">
                              Not Imported
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t bg-gray-50 rounded-b-xl sticky bottom-0 z-10">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              const selected = unregisteredNumbers.find(
                (n) => n.phoneNumberSid === selectedPhoneSid
              );
              if (selected) await handleRegisterNumber(selected);
            }}
            disabled={
              !selectedPhoneSid ||
              registeringPhoneId !== null ||
              registeredSids.has(selectedPhoneSid || "")
            }
            className="font-semibold px-8"
          >
            {registeringPhoneId ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Importing...
              </>
            ) : (
              "Import"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
