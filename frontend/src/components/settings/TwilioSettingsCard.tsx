"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  Phone,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Eye,
  EyeOff,
  TestTube,
  Settings,
  Trash2,
} from "lucide-react";

export function TwilioSettingsCard() {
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
    setCredentials(prev => ({ ...prev, [field]: value }));
    // Clear test result when credentials change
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
        success(`Credentials are valid! Found ${response.data.phoneNumberCount} phone number(s)`);
      } else {
        showError(`Invalid credentials: ${response.data.error}`);
      }
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to test Twilio credentials");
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

    // Validate Account SID format
    if (!credentials.accountSid.startsWith("AC") || credentials.accountSid.length !== 34) {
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
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage('update'));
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
    if (window.confirm("Are you sure you want to remove your Twilio credentials? This will disable phone number management.")) {
      try {
        await deleteCredentialsMutation.mutateAsync();
        success("Twilio credentials removed successfully");
        setIsEditing(false);
        setCredentials({ accountSid: "", authToken: "" });
        setTestResult(null);
      } catch (err: any) {
        const errorMessage = handleApiError(err, "Failed to remove Twilio credentials");
        showError(errorMessage);
      }
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-gray-600">Loading settings...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Phone className="h-5 w-5" />
          Twilio Configuration
        </CardTitle>
        <CardDescription>
          Configure your Twilio credentials to manage phone numbers for voice agents
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current Status */}
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-3">
            {isConfigured ? (
              <CheckCircle className="h-5 w-5 text-green-500" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-500" />
            )}
            <div>
              <p className="font-medium">
                {isConfigured ? "Twilio Configured" : "Twilio Not Configured"}
              </p>
              <p className="text-sm text-gray-600">
                {isConfigured
                  ? `Account SID: ${settings?.accountSid || "••••••••••"}`
                  : "Add your Twilio credentials to manage phone numbers"
                }
              </p>
            </div>
          </div>
          <Badge variant={isConfigured ? "default" : "secondary"}>
            {isConfigured ? "Active" : "Inactive"}
          </Badge>
        </div>


        {/* Configuration Form */}
        {(isEditing || !isConfigured) && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="accountSid">Twilio Account SID</Label>
              <Input
                id="accountSid"
                placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={credentials.accountSid}
                onChange={(e) => handleInputChange("accountSid", e.target.value)}
                className="font-mono"
              />
              <p className="text-xs text-gray-500">
                Your Twilio Account SID (starts with "AC")
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="authToken">Twilio Auth Token</Label>
              <div className="relative">
                <Input
                  id="authToken"
                  type={showAuthToken ? "text" : "password"}
                  placeholder="Your Twilio Auth Token"
                  value={credentials.authToken}
                  onChange={(e) => handleInputChange("authToken", e.target.value)}
                  className="font-mono pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowAuthToken(!showAuthToken)}
                >
                  {showAuthToken ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-gray-500">
                Your Twilio Auth Token (keep this secure)
              </p>
            </div>

            {/* Test Result */}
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
                    {testResult.valid ? "Credentials Valid" : "Credentials Invalid"}
                  </span>
                </div>
                {testResult.valid && testResult.phoneCount !== undefined && (
                  <p className="text-sm text-gray-600 mt-1">
                    Found {testResult.phoneCount} phone number(s) in your account
                  </p>
                )}
                {!testResult.valid && testResult.error && (
                  <p className="text-sm text-red-600 mt-1">{testResult.error}</p>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleTestCredentials}
                disabled={
                  testCredentialsMutation.isPending ||
                  !credentials.accountSid ||
                  !credentials.authToken
                }
              >
                {testCredentialsMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <TestTube className="h-4 w-4 mr-2" />
                )}
                Test Credentials
              </Button>
              <Button
                onClick={handleSaveCredentials}
                disabled={
                  updateSettingsMutation.isPending ||
                  !credentials.accountSid ||
                  !credentials.authToken ||
                  (testResult ? !testResult.valid : false)
                }
              >
                {updateSettingsMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Settings className="h-4 w-4 mr-2" />
                )}
                Save Credentials
              </Button>
              {isEditing && (
                <Button variant="outline" onClick={handleCancelEditing}>
                  Cancel
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Edit and Delete Buttons for Configured State */}
        {isConfigured && !isEditing && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleStartEditing}>
              <Settings className="h-4 w-4 mr-2" />
              Update Credentials
            </Button>
            <Button
              variant="outline"
              onClick={handleDeleteCredentials}
              disabled={deleteCredentialsMutation.isPending}
              className="text-red-600 border-red-200 hover:bg-red-50"
            >
              {deleteCredentialsMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Remove Credentials
            </Button>
          </div>
        )}

        {/* Help Text */}
        <div className="text-xs text-gray-500 space-y-1">
          <p>• Your Twilio credentials are encrypted and stored securely</p>
          <p>• These credentials are used to manage phone numbers for your voice agents</p>
          <p>• You can find your credentials in your Twilio Console dashboard</p>
        </div>
      </CardContent>
    </Card>
  );
}