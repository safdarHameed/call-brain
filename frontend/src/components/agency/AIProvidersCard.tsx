"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAgencySettings,
  useUpdateAgencySettings,
} from "@/hooks/api/useAgencySettings";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import {
  Bot,
  CheckCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Settings,
  Key,
  Loader2,
} from "lucide-react";
import { CustomLoader } from "@/components/ui/custom-loader";

export function AIProvidersCard() {
  const { data: settingsData, isLoading } = useAgencySettings();
  const updateSettingsMutation = useUpdateAgencySettings();
  const { success, error: showError } = useToastContext();

  const [selectedProvider, setSelectedProvider] = useState<"vapi" | "retell">(
    "vapi"
  );
  const [apiKeys, setApiKeys] = useState({
    vapiApiKey: "",
    retellApiKey: "",
    retellWebhookSecret: "",
  });
  const [showKeys, setShowKeys] = useState({
    vapi: false,
    retell: false,
    retellWebhookSecret: false,
  });
  const [isEditing, setIsEditing] = useState(false);

  const settings = settingsData?.data;

  // Initialize form when data loads or editing starts
  const handleStartEditing = () => {
    if (settings) {
      setSelectedProvider(settings.selectedProvider);
    }
    setApiKeys({ vapiApiKey: "", retellApiKey: "", retellWebhookSecret: "" }); // Always start with empty keys for security
    setIsEditing(true);
  };

  const handleSaveSettings = async () => {
    try {
      // Validate that the required API key is provided
      if (selectedProvider === "vapi" && !apiKeys.vapiApiKey) {
        showError("VAPI API key is required when selecting VAPI as provider");
        return;
      }
      if (selectedProvider === "retell") {
        if (!apiKeys.retellApiKey) {
          showError(
            "Retell AI API key is required when selecting Retell as provider"
          );
          return;
        }
        if (!apiKeys.retellWebhookSecret) {
          showError(
            "Retell webhook secret is required when selecting Retell as provider"
          );
          return;
        }
      }

      await updateSettingsMutation.mutateAsync({
        selectedProvider,
        apiKeys: {
          ...(selectedProvider === "vapi" && {
            vapiApiKey: apiKeys.vapiApiKey,
          }),
          ...(selectedProvider === "retell" && {
            retellApiKey: apiKeys.retellApiKey,
            retellWebhookSecret: apiKeys.retellWebhookSecret,
          }),
        },
      });

      success(
        `AI provider settings updated successfully. Selected provider: ${selectedProvider.toUpperCase()}`
      );
      setIsEditing(false);
      setApiKeys({ vapiApiKey: "", retellApiKey: "", retellWebhookSecret: "" }); // Clear keys after save
    } catch (err: any) {
      const errorMessage = handleApiError(
        err,
        "Failed to update AI provider settings"
      );
      showError(errorMessage);
    }
  };

  const handleCancelEditing = () => {
    setIsEditing(false);
    setApiKeys({ vapiApiKey: "", retellApiKey: "" });
    if (settings) {
      setSelectedProvider(settings.selectedProvider);
    }
  };

  const getProviderBadge = (
    provider: "vapi" | "retell",
    isSelected: boolean,
    hasKey: boolean
  ) => {
    if (isSelected && hasKey) {
      return <Badge className="bg-green-100 text-green-800">Active</Badge>;
    }
    if (hasKey) {
      return <Badge variant="outline">Configured</Badge>;
    }
    return <Badge variant="secondary">Not Configured</Badge>;
  };

  const getProviderIcon = (
    provider: "vapi" | "retell",
    isSelected: boolean,
    hasKey: boolean
  ) => {
    if (isSelected && hasKey) {
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    }
    if (hasKey) {
      return <Settings className="h-5 w-5 text-blue-500" />;
    }
    return <AlertTriangle className="h-5 w-5 text-gray-400" />;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="flex items-center gap-2">
            <CustomLoader size="sm" />
            <span className="text-gray-600">
              Loading AI provider settings...
            </span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-5 w-5" />
          AI Providers Configuration
        </CardTitle>
        <CardDescription>
          Configure your AI provider settings for voice agents (VAPI and Retell
          AI)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current Configuration */}
        {settings && !isEditing && (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                {getProviderIcon(
                  settings.selectedProvider,
                  true,
                  settings.isConfigured
                )}
                <div>
                  <p className="font-medium">
                    Current Provider: {settings.selectedProvider.toUpperCase()}
                  </p>
                  <p className="text-sm text-gray-600">
                    {settings.isConfigured
                      ? "Provider is configured and ready to use"
                      : "Provider configuration incomplete"}
                  </p>
                </div>
              </div>
              {getProviderBadge(
                settings.selectedProvider,
                true,
                settings.isConfigured
              )}
            </div>

            {/* Provider Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-2">
                  {getProviderIcon(
                    "vapi",
                    settings.selectedProvider === "vapi",
                    settings.hasVapiKey
                  )}
                  <span className="font-medium">VAPI</span>
                </div>
                {getProviderBadge(
                  "vapi",
                  settings.selectedProvider === "vapi",
                  settings.hasVapiKey
                )}
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-2">
                  {getProviderIcon(
                    "retell",
                    settings.selectedProvider === "retell",
                    settings.hasRetellKey
                  )}
                  <span className="font-medium">Retell AI</span>
                </div>
                {getProviderBadge(
                  "retell",
                  settings.selectedProvider === "retell",
                  settings.hasRetellKey
                )}
              </div>
            </div>
          </div>
        )}

        {/* Configuration Form */}
        {isEditing && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="provider">Select AI Provider</Label>
              <Select
                value={selectedProvider}
                onValueChange={(value: "vapi" | "retell") =>
                  setSelectedProvider(value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select AI provider" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vapi">VAPI</SelectItem>
                  <SelectItem value="retell">Retell AI</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500">
                Choose your primary AI provider for voice agents
              </p>
            </div>

            {/* VAPI Configuration */}
            {selectedProvider === "vapi" && (
              <div className="space-y-2">
                <Label htmlFor="vapiKey">VAPI API Key</Label>
                <div className="relative">
                  <Input
                    id="vapiKey"
                    type={showKeys.vapi ? "text" : "password"}
                    placeholder="Enter your VAPI API key"
                    value={apiKeys.vapiApiKey}
                    onChange={(e) =>
                      setApiKeys((prev) => ({
                        ...prev,
                        vapiApiKey: e.target.value,
                      }))
                    }
                    className="font-mono pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() =>
                      setShowKeys((prev) => ({ ...prev, vapi: !prev.vapi }))
                    }
                  >
                    {showKeys.vapi ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="text-xs text-gray-500">
                  Your VAPI API key from the VAPI dashboard
                </p>
              </div>
            )}

            {/* Retell AI Configuration */}
            {selectedProvider === "retell" && (
              <div className="space-y-2">
                <Label htmlFor="retellKey">Retell AI API Key</Label>
                <div className="relative">
                  <Input
                    id="retellKey"
                    type={showKeys.retell ? "text" : "password"}
                    placeholder="Enter your Retell AI API key"
                    value={apiKeys.retellApiKey}
                    onChange={(e) =>
                      setApiKeys((prev) => ({
                        ...prev,
                        retellApiKey: e.target.value,
                      }))
                    }
                    className="font-mono pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() =>
                      setShowKeys((prev) => ({ ...prev, retell: !prev.retell }))
                    }
                  >
                    {showKeys.retell ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="text-xs text-gray-500">
                  Your Retell AI API key from the Retell dashboard
                </p>
                
                <Label htmlFor="retellWebhookSecret">
                  Retell Webhook Secret <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="retellWebhookSecret"
                    type={showKeys.retellWebhookSecret ? "text" : "password"}
                    placeholder="Enter your Retell webhook secret"
                    value={apiKeys.retellWebhookSecret}
                    onChange={(e) =>
                      setApiKeys((prev) => ({
                        ...prev,
                        retellWebhookSecret: e.target.value,
                      }))
                    }
                    className="font-mono pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() =>
                      setShowKeys((prev) => ({ ...prev, retellWebhookSecret: !prev.retellWebhookSecret }))
                    }
                  >
                    {showKeys.retellWebhookSecret ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="text-xs text-gray-500">
                  Required: Webhook secret for verifying Retell webhooks. Get this from your Retell dashboard (API keys with webhook badge).
                </p>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2">
          {!isEditing ? (
            <Button onClick={handleStartEditing} variant="outline">
              <Settings className="h-4 w-4 mr-2" />
              Configure Providers
            </Button>
          ) : (
            <>
              <Button
                onClick={handleSaveSettings}
                disabled={updateSettingsMutation.isPending}
              >
                {updateSettingsMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Key className="h-4 w-4 mr-2" />
                )}
                Save Configuration
              </Button>
              <Button variant="outline" onClick={handleCancelEditing}>
                Cancel
              </Button>
            </>
          )}
        </div>

        {/* Help Text */}
        <div className="text-xs text-gray-500 space-y-1">
          <p>• API keys are encrypted and stored securely</p>
          <p>• You can switch between providers at any time</p>
          <p>• Both providers can be configured, but only one is active</p>
          <p>• Get your API keys from the respective provider dashboards</p>
        </div>
      </CardContent>
    </Card>
  );
}
