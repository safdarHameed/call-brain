"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogPortal,
  DialogOverlay,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  useClientSettings,
  useUpdateClientSettings,
  useTestTwilioCredentials,
  useDeleteTwilioCredentials,
  TwilioCredentials,
} from "@/hooks/api/useClientSettings";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import {
  CheckCircle,
  AlertTriangle,
  Loader2,
  Eye,
  EyeOff,
  TestTube,
  Settings,
  Trash2,
  ExternalLink,
} from "lucide-react";
import Image from "next/image";

interface TwilioIntegrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TwilioIntegrationDialog({
  open,
  onOpenChange,
}: TwilioIntegrationDialogProps) {
  const { data: settingsData, isLoading } = useClientSettings();
  const updateSettingsMutation = useUpdateClientSettings();
  const testCredentialsMutation = useTestTwilioCredentials();
  const deleteCredentialsMutation = useDeleteTwilioCredentials();
  const { success, error: showError } = useToastContext();

  const [credentials, setCredentials] = useState<TwilioCredentials>({
    accountSid: "",
    authToken: "",
  });
  const [showAuthToken, setShowAuthToken] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [testResult, setTestResult] = useState<{
    tested: boolean;
    valid: boolean;
    phoneCount?: number;
    error?: string;
  } | null>(null);

  const settings = settingsData?.data;
  const isConfigured = settings?.hasTwilioCredentials || false;

  const handleInputChange = (field: keyof TwilioCredentials, value: string) => {
    setCredentials((prev) => ({ ...prev, [field]: value }));
    setTestResult(null);
  };

  const handleTestCredentials = async () => {
    if (!credentials.accountSid || !credentials.authToken) {
      showError("Please enter both Account SID and Auth Token");
      return;
    }

    try {
      const response = await testCredentialsMutation.mutateAsync(credentials);
      setTestResult({
        tested: true,
        valid: response.data.valid,
        phoneCount: response.data.phoneNumberCount,
        error: response.data.error,
      });

      if (response.data.valid) {
        success(
          `Credentials are valid! Found ${response.data.phoneNumberCount} phone number(s)`
        );
      } else {
        showError(`Invalid credentials: ${response.data.error}`);
      }
    } catch (err: any) {
      const errorMessage = handleApiError(
        err,
        "Failed to test Twilio credentials"
      );
      showError(errorMessage);
      setTestResult({
        tested: true,
        valid: false,
        error: errorMessage,
      });
    }
  };

  const handleSaveCredentials = async () => {
    if (!credentials.accountSid || !credentials.authToken) {
      showError("Please enter both Account SID and Auth Token");
      return;
    }

    if (
      !credentials.accountSid.startsWith("AC") ||
      credentials.accountSid.length !== 34
    ) {
      showError("Account SID must start with 'AC' and be 34 characters long");
      return;
    }

    try {
      await updateSettingsMutation.mutateAsync({
        twilioCredentials: credentials,
      });
      success("Twilio credentials saved successfully");
      setIsEditing(false);
      setCredentials({ accountSid: "", authToken: "" });
      setTestResult(null);
      onOpenChange(false);
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("update"));
      showError(errorMessage);
    }
  };

  const handleStartEditing = () => {
    setIsEditing(true);
    setCredentials({ accountSid: "", authToken: "" });
    setTestResult(null);
  };

  const handleCancelEditing = () => {
    setIsEditing(false);
    setCredentials({ accountSid: "", authToken: "" });
    setTestResult(null);
  };

  const handleDeleteCredentials = async () => {
    if (
      window.confirm("Are you sure you want to remove your Twilio credentials?")
    ) {
      try {
        await deleteCredentialsMutation.mutateAsync();
        success("Twilio credentials removed successfully");
        setIsEditing(false);
        setCredentials({ accountSid: "", authToken: "" });
        setTestResult(null);
      } catch (err: any) {
        const errorMessage = handleApiError(
          err,
          "Failed to remove Twilio credentials"
        );
        showError(errorMessage);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border-0 shadow-2xl rounded-2xl p-0 fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95">
          <div className="bg-gradient-to-r from-gray-50 to-white p-6 rounded-t-2xl border-b border-gray-100 relative">
            <DialogHeader className="space-y-0">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl bg-red-50 flex items-center justify-center shadow-sm border border-red-100">
                  <Image
                    src="/twilio-icon.svg"         
                    alt="Twilio"
                    width={36}
                    height={36}
                    className="w-9 h-9"
                  />
                </div>
                <div>
                  <DialogTitle className="text-2xl font-bold text-gray-900">
                    Twilio
                  </DialogTitle>
                  <DialogDescription className="text-gray-600 mt-1">
                    Import your subaccounts from Twilio
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
                                </div>

          <div className="p-6 space-y-6">
            <div className="bg-gradient-to-r from-primary-50 to-primary-100 p-4 rounded-xl border border-primary-200">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-semibold text-gray-900">Support</p>
                  <p className="text-xs text-gray-500">Documentation</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-gray-900">Website</p>
                  <a
                    href="https://www.twilio.com/docs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1 justify-end"
                  >
                    https://www.twilio.com/docs
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-primary-500" />
                  <span className="text-gray-600 font-medium">
                    Loading settings...
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-primary-200 rounded-xl p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center ${
                        isConfigured ? "bg-green-100" : "bg-amber-100"
                      }`}
                    >
                      {isConfigured ? (
                        <CheckCircle className="h-6 w-6 text-green-600" />
                      ) : (
                        <AlertTriangle className="h-6 w-6 text-amber-600" />
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 text-base">
                        {isConfigured
                          ? "Twilio Connected"
                          : "Twilio Not Connected"}
                      </p>
                      <p className="text-sm text-gray-500 mt-1">
                        {isConfigured
                          ? `Account SID: ${
                              settings?.accountSid || "••••••••••"
                            }`
                          : "Connect your Twilio account to get started"}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={isConfigured ? "default" : "secondary"}
                    className={`px-3 py-1 text-xs font-medium ${
                      isConfigured
                        ? "bg-green-100 text-green-800 border-green-200"
                        : "bg-gray-100 text-gray-600 border-gray-200"
                    }`}
                  >
                    {isConfigured ? "Connected" : "Not Connected"}
                  </Badge>
                </div>
              </div>
            )}
            <div className="">
              {(isEditing || !isConfigured) && (
                <div className="space-y-5 bg-gray-50 rounded-xl p-5 border border-primary-200">
                  <div className="space-y-3">
                    <Label
                      htmlFor="accountSid"
                      className="text-sm font-semibold text-gray-700"
                    >
                      Twilio Account SID
                    </Label>
                    <Input
                      id="accountSid"
                      type="text"
                      placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      value={credentials.accountSid}
                      onChange={(e) =>
                        handleInputChange("accountSid", e.target.value)
                      }
                      className="font-mono h-12 bg-white border-gray-300 focus:border-primary-500 focus:ring-primary-500"
                    />
                    <p className="text-xs text-gray-500">
                      Your Twilio Account SID (starts with "AC")
                    </p>
                  </div>

                  <div className="space-y-3">
                    <Label
                      htmlFor="authToken"
                      className="text-sm font-semibold text-gray-700"
                    >
                      Twilio Auth Token
                    </Label>
                    <div className="relative">
                      <Input
                        id="authToken"
                        type={showAuthToken ? "text" : "password"}
                        placeholder="Your Twilio Auth Token"
                        value={credentials.authToken}
                        onChange={(e) =>
                          handleInputChange("authToken", e.target.value)
                        }
                        className="font-mono h-12 bg-white border-gray-300 focus:border-primary-500 focus:ring-primary-500 pr-12"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                        onClick={() => setShowAuthToken(!showAuthToken)}
                      >
                        {showAuthToken ? (
                          <EyeOff className="h-4 w-4 text-gray-400" />
                        ) : (
                          <Eye className="h-4 w-4 text-gray-400" />
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-gray-500">
                      Your Twilio Auth Token (keep this secure)
                    </p>
                  </div>

                  {testResult && (
                    <div
                      className={`p-3 rounded-lg border ${
                        testResult.valid
                          ? "bg-green-50 border-green-200"
                          : "bg-red-50 border-red-200"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {testResult.valid ? (
                          <CheckCircle className="h-4 w-4 text-green-500" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-red-500" />
                        )}
                        <span className="font-medium">
                          {testResult.valid
                            ? "Credentials Valid"
                            : "Credentials Invalid"}
                        </span>
                      </div>
                      {testResult.valid &&
                        testResult.phoneCount !== undefined && (
                          <p className="text-sm text-gray-600 mt-1">
                            Found {testResult.phoneCount} phone number(s) in
                            your account
                          </p>
                        )}
                      {!testResult.valid && testResult.error && (
                        <p className="text-sm text-red-600 mt-1">
                          {testResult.error}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex gap-3 pt-2">
                    <Button
                      variant="outline"
                      onClick={handleTestCredentials}
                      disabled={
                        testCredentialsMutation.isPending ||
                        !credentials.accountSid ||
                        !credentials.authToken
                      }
                      className="h-11 px-6 border-gray-300 hover:bg-gray-50 hover:border-gray-400"
                    >
                      {testCredentialsMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <TestTube className="h-4 w-4 mr-2" />
                      )}
                      Test Connection
                    </Button>
                    <Button
                      onClick={handleSaveCredentials}
                      disabled={
                        updateSettingsMutation.isPending ||
                        !credentials.accountSid ||
                        !credentials.authToken ||
                        (testResult ? !testResult.valid : false)
                      }
                      className="h-11 px-8 font-medium"
                    >
                      {updateSettingsMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Settings className="h-4 w-4 mr-2" />
                      )}
                      Connect
                    </Button>
                    {isEditing && (
                      <Button
                        variant="outline"
                        onClick={handleCancelEditing}
                        className="h-11 px-6 border-gray-300 hover:bg-gray-50"
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {isConfigured && !isEditing && (
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={handleStartEditing}
                    className="flex-1 h-11 border-gray-300 hover:bg-gray-50"
                  >
                    <Settings className="h-4 w-4 mr-2" />
                    Update Connection
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleDeleteCredentials}
                    disabled={deleteCredentialsMutation.isPending}
                    className="h-11 px-6 text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
                  >
                    {deleteCredentialsMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4 mr-2" />
                    )}
                    Disconnect
                  </Button>
                </div>
              )}
            </div>{" "}
          </div>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}
