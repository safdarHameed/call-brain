"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AgencyLayout } from "@/components/layouts/AgencyLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { VideoGuideButton } from "@/components/common/VideoGuideButton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAgencySettings } from "@/hooks/api/useAgencySettings";
import {
  useUpdateAgencySettings,
  useUpdateElevenLabsSetting,
} from "@/hooks/api/useAgencySettings";
import { useToastContext } from "@/providers/ToastProvider";
import { useGhlInstall, useGhlInstalledLocations } from "@/hooks/api/useGhl";
import {
  isGhlTokenExpiredError,
  isGhlNotInstalledError,
} from "@/utils/errorHandler";
// Remove Switch import as it doesn't exist - we'll use a custom toggle
// Removed old branding system - using CSS variables now
import {
  CheckCircle,
  AlertTriangle,
  Loader2,
  Eye,
  EyeOff,
  Copy,
  RefreshCw,
  Bot,
  Settings,
  Zap,
  X,
  ExternalLink,
} from "lucide-react";
import { StripeConnectCard } from "@/components/stripe/StripeConnectCard";
import { CreditCard } from "lucide-react";
import Image from "next/image";
import { useStripeAccountStatus } from "@/hooks/api/useStripe";
import { cn } from "@/lib/utils";

// Update the provider definitions
const aiProviders = [
  {
    id: "vapi",
    name: "VAPI",
    description: "Voice API for advanced telephony.",
    connected: false,
    logo: "/Logo-Vapi.png", // ✅ Use actual VAPI logo
  },
  {
    id: "retell",
    name: "Retell AI",
    description: "Conversational AI for voice agents.",
    connected: false,
    logo: "/retell-logo.png", // ✅ Use actual Retell logo
  },
];

const stripeProvider = {
  id: "stripe",
  name: "Stripe",
  description:
    "Connect Stripe to enable billing and payments for your SaaS platform.",
  logo: "/stripe.jpeg", // ✅ Already using actual Stripe logo
};

const ghlProvider = {
  id: "ghl",
  name: "GoHighLevel",
  description: "Install GoHighLevel app to manage appointments and contacts.",
  logo: "/GHlLogo.png", // ✅ Use actual GHL logo
};

const upcomingIntegrations = [
  {
    id: "servicetitan",
    name: "Service Titan",
    description: "All-in-one software for residential and commercial service businesses.",
    logo: "/ServiceTitan_Logo.png",
  },
  {
    id: "housecallpro",
    name: "Housecall Pro",
    description: "Field service management software for scheduling, dispatching, and payments.",
    logo: "/housecall-pro.jpg",
  },
];

function IntegrationConfigDialog({
  open,
  onClose,
  provider,
}: {
  open: boolean;
  onClose: () => void;
  provider: any;
}) {
  const { data: settingsData, isLoading } = useAgencySettings();
  const updateSettings = useUpdateAgencySettings();
  const updateElevenLabsSetting = useUpdateElevenLabsSetting();
  const { success, error } = useToastContext();
  const [apiKey, setApiKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [saved, setSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState(""); // ✅ Add error state
  const [elevenLabsEnabled, setElevenLabsEnabled] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);

  // Determine masked key and active status
  let maskedKey = "";
  let maskedWebhookSecret = "";
  let isActive = false;
  if (settingsData?.data && provider) {
    if (provider.id === "vapi") {
      maskedKey = settingsData.data.maskedVapiKey || "";
      isActive = settingsData.data.selectedProvider === "vapi";
    }
    if (provider.id === "retell") {
      maskedKey = settingsData.data.maskedRetellKey || "";
      maskedWebhookSecret = settingsData.data.maskedRetellWebhookSecret || "";
      isActive = settingsData.data.selectedProvider === "retell";
    }
  }

  useEffect(() => {
    console.log("useEffect called ");
    setApiKey(""); // clear only when provider changes (dialog open)
    setWebhookSecret(""); // clear webhook secret too
    setSaved(false);
    setErrorMessage("");
  }, [provider]); // ✅ only provider dependency

  // Handle ElevenLabs toggle state separately
  useEffect(() => {
    if (settingsData?.data) {
      setElevenLabsEnabled(settingsData.data.elevenLabsEnabled || false);
    }
  }, [settingsData]);

  const handleSave = async () => {
    setSaved(false);
    setErrorMessage(""); // ✅ Clear previous errors

    try {
      const payload: any = { apiKeys: {}, selectedProvider: provider.id };
      if (provider.id === "vapi") {
        payload.apiKeys.vapiApiKey = apiKey;
        payload.elevenLabsEnabled = elevenLabsEnabled;
      }
      if (provider.id === "retell") {
        if (!apiKey.trim()) {
          setErrorMessage("Retell AI API key is required");
          return;
        }
        if (!webhookSecret.trim()) {
          setErrorMessage("Retell webhook secret is required");
          return;
        }
        payload.apiKeys.retellApiKey = apiKey;
        payload.apiKeys.retellWebhookSecret = webhookSecret;
      }

      await updateSettings.mutateAsync(payload);
      setSaved(true);
      success(`${provider.name} configuration saved successfully!`);
    } catch (err: any) {
      console.error("Failed to save configuration:", err);

      // ✅ Extract error message from response
      let errorMsg = "Failed to save configuration";
      if (err?.response?.data?.error?.message) {
        errorMsg = err.response.data.error.message;
      } else if (err?.message) {
        errorMsg = err.message;
      }

      setErrorMessage(errorMsg);
      error(errorMsg);
    }
  };

  const handleElevenLabsToggle = async (checked: boolean) => {
    try {
      setElevenLabsEnabled(checked);
      await updateElevenLabsSetting.mutateAsync({ elevenLabsEnabled: checked });
      success(
        `ElevenLabs integration ${
          checked ? "enabled" : "disabled"
        } successfully!`
      );
    } catch (err: any) {
      console.error("Failed to update ElevenLabs setting:", err);
      // Revert the toggle state on error
      setElevenLabsEnabled(!checked);
      error("Failed to update ElevenLabs setting");
    }
  };

  if (!open || !provider) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-8 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-700"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-3 mb-4">
          {provider.logo ? (
            <img
              src={provider.logo}
              alt={`${provider.name} logo`}
              className="w-8 h-8 object-contain"
            />
          ) : (
            <div className="w-8 h-8 bg-gray-200 rounded flex items-center justify-center">
              <Bot className="h-4 w-4 text-gray-400" />
            </div>
          )}
          <h2 className="text-xl font-bold">{provider.name} Configuration</h2>
          {isActive && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-xs font-semibold">
              Active
            </span>
          )}
        </div>
        <p className="text-gray-600 mb-6">
          Enter your <strong>Private Key</strong> to connect {provider.name}.
          <br />
          <span className="text-sm text-blue-600 mt-1 block">
            This should be your Private Key (not Public Key) from your{" "}
            {provider.name} dashboard
          </span>
        </p>

        {/* ✅ Add error message display */}
        {errorMessage && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
            <div className="flex items-center">
              <AlertTriangle className="h-4 w-4 text-red-500 mr-2" />
              <p className="text-sm text-red-600">{errorMessage}</p>
            </div>
          </div>
        )}

        {maskedKey && (
          <div className="mb-4">
            <Label className="text-xs text-gray-500">Current API Key</Label>
            <div className="mt-1 px-3 py-2 bg-gray-100 rounded text-gray-700 font-mono text-sm tracking-widest select-all">
              {maskedKey}
            </div>
          </div>
        )}
        <div className="space-y-4">
          <div>
            <Label
              htmlFor="apiKey"
              className="text-sm font-medium text-gray-700"
            >
              API Key
            </Label>
            <Input
              id="apiKey"
              type="password"
              placeholder={`Enter your ${provider.name} API key`}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="mt-1"
            />
          </div>

          {/* Retell Webhook Secret - Only show for Retell */}
          {provider.id === "retell" && (
            <>
              {maskedWebhookSecret && (
                <div className="mb-2">
                  <Label className="text-xs text-gray-500">Current Webhook Secret</Label>
                  <div className="mt-1 px-3 py-2 bg-gray-100 rounded text-gray-700 font-mono text-sm tracking-widest select-all">
                    {maskedWebhookSecret}
                  </div>
                </div>
              )}
              <div>
                <Label
                  htmlFor="webhookSecret"
                  className="text-sm font-medium text-gray-700"
                >
                  Webhook Secret <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="webhookSecret"
                    type={showWebhookSecret ? "text" : "password"}
                    placeholder="Enter your Retell webhook secret"
                    value={webhookSecret}
                    onChange={(e) => setWebhookSecret(e.target.value)}
                    className="mt-1 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWebhookSecret(!showWebhookSecret)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showWebhookSecret ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Required: Webhook secret for verifying Retell webhooks. Get this from your Retell dashboard (API keys with webhook badge).
                </p>
              </div>
            </>
          )}

          {/* ElevenLabs Toggle - Only show for VAPI */}
          {provider.id === "vapi" && (
            <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg bg-gray-50">
              <div className="flex-1">
                <Label className="text-sm font-medium text-gray-700">
                  ElevenLabs Integration
                </Label>
                <p className="text-xs text-gray-500 mt-1">
                  Enable ElevenLabs for advanced voice synthesis in your agents
                </p>
              </div>
              <button
                onClick={() => handleElevenLabsToggle(!elevenLabsEnabled)}
                disabled={updateElevenLabsSetting.isPending}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                  elevenLabsEnabled ? "bg-blue-600" : "bg-gray-200"
                } ${
                  updateElevenLabsSetting.isPending
                    ? "opacity-50 cursor-not-allowed"
                    : "cursor-pointer"
                }`}
                title={`${
                  elevenLabsEnabled ? "Disable" : "Enable"
                } ElevenLabs integration`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition-transform ${
                    elevenLabsEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          )}
        </div>
        <div className="flex gap-3 mt-6">
          <Button
            onClick={handleSave}
            disabled={
              !apiKey.trim() ||
              (provider.id === "retell" && !webhookSecret.trim()) ||
              updateSettings.isPending
            }
            className="flex-1"
          >
            {updateSettings.isPending ? "Saving..." : "Save"}
          </Button>
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

function GhlIntegrationCard() {
  const ghlInstall = useGhlInstall(
    `${
      typeof window !== "undefined" ? window.location.origin : ""
    }/agency/integrations`
  );
  const {
    data: ghlData,
    error: ghlError,
    isLoading: ghlLoading,
  } = useGhlInstalledLocations();
  const { success, error } = useToastContext();

  const handleInstall = async () => {
    try {
      await ghlInstall.mutateAsync();
      success("Opening GoHighLevel install page...");
    } catch (err) {
      error("Failed to open install page");
    }
  };

  // Determine status
  const isTokenExpired = isGhlTokenExpiredError(ghlError);
  const isNotInstalled = isGhlNotInstalledError(ghlError);
  const isConnected = !ghlError && ghlData?.success;

  // Determine status text and badge variant
  let statusText = "Configure";
  let statusVariant: "default" | "secondary" | "destructive" | "outline" =
    "secondary";
  let buttonText = "Install App";
  let buttonIcon = <ExternalLink className="h-4 w-4 mr-2" />;
  let showIcon = false;

  if (isConnected) {
    statusText = "Connected";
    statusVariant = "default";
    buttonText = "Configure";
    buttonIcon = <Settings className="h-4 w-4 mr-2" />;
    showIcon = true;
  } else if (isTokenExpired) {
    statusText = "Expired";
    statusVariant = "destructive";
    buttonText = "Reinstall App";
    buttonIcon = <RefreshCw className="h-4 w-4 mr-2" />;
  } else if (isNotInstalled) {
    statusText = "Not Installed";
    statusVariant = "secondary";
    buttonText = "Install App";
    buttonIcon = <ExternalLink className="h-4 w-4 mr-2" />;
  }

  return (
    <Card className="p-6 text-center hover:shadow-lg transition-shadow border border-gray-200 relative">
      <CardContent className="flex flex-col justify-between h-full p-0">
        <div className="flex justify-center relative">
          <div className="w-12 h-12 rounded-lg bg-green-50 flex items-center justify-center">
            <img
              src={ghlProvider.logo}
              alt={`${ghlProvider.name} logo`}
              className="w-8 h-8 object-contain"
            />
          </div>
          {/* Status Badge */}
          <div className="absolute -top-2 -right-2">
            <Badge
              variant={statusVariant}
              className={cn(
                "text-xs",
                statusVariant === "default" &&
                  "bg-green-100 text-green-800 border-green-200",
                statusVariant === "destructive" &&
                  "bg-orange-100 text-orange-800 border-orange-200",
                statusVariant === "secondary" &&
                  "bg-gray-100 text-gray-600 border-gray-200"
              )}
            >
              {ghlLoading ? "Loading..." : statusText}
            </Badge>
          </div>
        </div>
        <div>
          <div className="flex items-center justify-center gap-2 mb-2">
            <h3 className="font-semibold text-gray-900">{ghlProvider.name}</h3>
            {showIcon && <CheckCircle className="h-4 w-4 text-green-500" />}
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">
            {ghlProvider.description}
          </p>
        </div>
        <Button
          variant={isConnected ? "default" : "outline"}
          className={cn(
            "w-full mt-4",
            isConnected
              ? "bg-primary-500 text-white hover:bg-primary-600"
              : "border-gray-300 text-gray-700 hover:bg-gray-50"
          )}
          onClick={handleInstall}
          disabled={ghlInstall.isPending || ghlLoading}
        >
          {ghlInstall.isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Opening...
            </>
          ) : (
            <>
              {buttonIcon}
              {buttonText}
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

function AgencyIntegrationsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState("third-party");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<any>(null);
  const [stripeDialogOpen, setStripeDialogOpen] = useState(false);
  const { data: settingsData } = useAgencySettings();
  const { data: stripeStatusData } = useStripeAccountStatus();
  const { success, error: showError } = useToastContext();
  const { refetch: refetchGhlLocations } = useGhlInstalledLocations();
  // Removed old branding system - using CSS variables now
  const stripeStatus = stripeStatusData?.data?.data;
  const stripeConnected = stripeStatus?.connected || false;
  const stripeActive = false; // Stripe doesn't have 'active' in the same sense, but keep for badge consistency

  // Handle GHL OAuth callback redirect
  useEffect(() => {
    const ghlInstallStatus = searchParams.get("ghl_install");
    const errorMessage = searchParams.get("error");

    if (ghlInstallStatus === "success") {
      // Remove query params from URL
      router.replace("/agency/integrations", { scroll: false });
      // Show success message
      success("GoHighLevel app installed successfully! 🎉");
      // Refresh GHL locations data
      refetchGhlLocations();
    } else if (ghlInstallStatus === "error") {
      // Remove query params from URL
      router.replace("/agency/integrations", { scroll: false });
      // Show error message
      const errorMsg = errorMessage
        ? decodeURIComponent(errorMessage)
        : "Failed to install GoHighLevel app";
      showError(errorMsg);
    }
  }, [searchParams, router, success, showError, refetchGhlLocations]);

  const handleConfigure = (provider: any) => {
    setSelectedProvider(provider);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedProvider(null);
  };

  // Determine connection status for each provider
  const getProviderStatus = (providerId: string) => {
    if (!settingsData?.data) return { connected: false };
    if (providerId === "vapi") {
      return {
        connected: settingsData.data.hasVapiKey,
      };
    }
    if (providerId === "retell") {
      return {
        connected: settingsData.data.hasRetellKey,
      };
    }
    return { connected: false };
  };

  return (
    <div className="space-y-6 p-8 min-h-screen">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-gray-900">Integrations</h1>
          <div className="flex gap-2">
            <VideoGuideButton guideTitle="Connecting GHL" variant="outline" label="Connect GHL Guide" />
            <VideoGuideButton guideTitle="Vapi & Retell Connection" variant="outline" label="AI Provider Guide" />
          </div>
        </div>
        <p className="text-gray-600 mt-2">
          Take your journey to the next level with add-ons and integrations.
        </p>
      </div>
      {/* Tabs */}
      <div className="flex gap-8 border-b border-gray-200">
        <button
          onClick={() => setActiveTab("third-party")}
          className={cn(
            "pb-3 px-1 text-sm font-medium border-b-2 transition-colors",
            activeTab === "third-party"
              ? "font-semibold border-primary-500 text-primary-500"
              : "border-transparent text-gray-500 hover:text-gray-700"
          )}
        >
          Third-Party
        </button>
        <button
          onClick={() => setActiveTab("rest-api")}
          className={cn(
            "pb-3 px-1 text-sm font-medium border-b-2 transition-colors",
            activeTab === "rest-api"
              ? "font-semibold border-primary-500 text-primary-500"
              : "border-transparent text-gray-500 hover:text-gray-700"
          )}
        >
          Rest API
        </button>
      </div>
      {/* Content */}
      {activeTab === "third-party" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl">
          {/* Stripe Integration Card - Unified Design */}
          <Card className="p-6 text-center hover:shadow-lg transition-shadow border border-gray-200 relative">
            <CardContent className="flex flex-col justify-between h-full p-0">
              <div className="flex justify-center relative">
                <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center overflow-hidden">
                  <Image
                    src={stripeProvider.logo}
                    alt="Stripe"
                    width={40}
                    height={40}
                    className="object-contain w-8 h-8"
                  />
                </div>
                {/* Status Badges */}
                <div className="absolute -top-2 -right-2 flex flex-col gap-1 items-end">
                  {stripeConnected && (
                    <Badge className="bg-green-100 text-green-800 border-green-200 text-xs hover:bg-green-100">
                      Connected
                    </Badge>
                  )}
                  {stripeActive && (
                    <Badge
                      className="text-xs bg-primary-100 border-primary-200 hover:bg-primary-100"
                      style={{ color: "rgb(var(--color-on-primary))" }}
                    >
                      Active
                    </Badge>
                  )}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-2 mb-2">
                  <h3 className="font-semibold text-gray-900">
                    {stripeProvider.name}
                  </h3>
                  {stripeConnected && (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  )}
                </div>
                <p className="text-sm text-gray-600 leading-relaxed">
                  {stripeProvider.description}
                </p>
              </div>
              <Button
                variant={stripeConnected ? "default" : "outline"}
                className={cn(
                  "w-full mt-4",
                  stripeConnected
                    ? "bg-primary-500 text-white hover:bg-primary-600"
                    : "border-gray-300 text-gray-700 hover:bg-gray-50"
                )}
                onClick={() => setStripeDialogOpen(true)}
              >
                {stripeConnected ? (
                  <>
                    <Settings className="h-4 w-4 mr-2" />
                    Configure
                  </>
                ) : (
                  "Connect"
                )}
              </Button>
            </CardContent>
          </Card>

          {/* GHL Integration Card */}
          <GhlIntegrationCard />

          {/* Existing AI Providers */}
          {aiProviders.map((provider) => {
            const status = getProviderStatus(provider.id);
            return (
              <Card
                key={provider.id}
                className="p-6 text-center hover:shadow-lg transition-shadow border border-gray-200 relative"
              >
                <CardContent className="flex flex-col justify-between h-full p-0">
                  <div className="flex justify-center relative">
                    <div className="w-12 h-12 rounded-lg bg-purple-50 flex items-center justify-center">
                      <img
                        src={provider.logo}
                        alt={`${provider.name} logo`}
                        className="w-8 h-8 object-contain"
                      />
                    </div>
                    {/* Status Badges */}
                    <div className="absolute -top-2 -right-2 flex flex-col gap-1 items-end">
                      {status.connected && (
                        <Badge className="bg-green-100 text-green-800 border-green-200 text-xs hover:bg-green-100">
                          Connected
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <h3 className="font-semibold text-gray-900">
                        {provider.name}
                      </h3>
                      {status.connected && (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      )}
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {provider.description}
                    </p>
                  </div>
                  <Button
                    variant={status.connected ? "default" : "outline"}
                    className={cn(
                      "w-full mt-4",
                      status.connected
                        ? "bg-primary-500 text-white hover:bg-primary-600"
                        : "border-gray-300 text-gray-700 hover:bg-gray-50"
                    )}
                    onClick={() => handleConfigure(provider)}
                  >
                    {status.connected ? (
                      <>
                        <Settings className="h-4 w-4 mr-2" />
                        Configure
                      </>
                    ) : (
                      "Connect"
                    )}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
          
          {/* Upcoming Integrations */}
          {upcomingIntegrations.map((provider) => (
            <Card
              key={provider.id}
              className="p-6 text-center border border-gray-200 relative opacity-75"
            >
              <CardContent className="flex flex-col justify-between h-full p-0">
                <div className="flex justify-center relative">
                  <div className="w-12 h-12 rounded-lg bg-gray-50 flex items-center justify-center overflow-hidden">
                    <img
                      src={provider.logo}
                      alt={`${provider.name} logo`}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  {/* Status Badge */}
                  <div className="absolute -top-2 -right-2">
                    <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-600">
                      Coming Soon
                    </Badge>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-2 mb-2 mt-4">
                    <h3 className="font-semibold text-gray-900">
                      {provider.name}
                    </h3>
                  </div>
                  <p className="text-sm text-gray-600 leading-relaxed mb-4">
                    {provider.description}
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="w-full mt-auto border-gray-200 text-gray-400 cursor-not-allowed hover:bg-transparent"
                  disabled
                >
                  Coming Soon
                </Button>
              </CardContent>
            </Card>
          ))}
          {/* Stripe Dialog Modal */}
          {stripeDialogOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-8 relative">
                <button
                  onClick={() => setStripeDialogOpen(false)}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-700"
                >
                  <X className="w-5 h-5" />
                </button>
                <StripeConnectCard />
              </div>
            </div>
          )}
        </div>
      )}
      {activeTab === "rest-api" && (
        <div className="max-w-2xl mt-8 text-center text-gray-400 text-lg border border-dashed border-gray-200 rounded-xl p-12 mx-auto">
          <Zap className="w-8 h-8 mx-auto mb-4 text-primary-500/60" />
          <div>REST API integration options will be available soon.</div>
        </div>
      )}
      <IntegrationConfigDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        provider={selectedProvider}
      />
    </div>
  );
}

export default function AgencyIntegrationsPage() {
  return (
    <AgencyLayout activeItem="integrations">
      <AgencyIntegrationsContent />
    </AgencyLayout>
  );
}
