"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useWhitelabelSettings as useWhitelabelSettingsAPI,
  useUpdateWhitelabelSettings,
} from "@/hooks/api/useWhitelabelSettings";
import { useDomains } from "@/hooks/api/useDomains";
import { useUploadFavicon } from "@/hooks/api/useFavicon";
import { useUploadLogo } from "@/hooks/api/useLogo";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import { cn } from "@/lib/utils";
import {
  Globe,
  Image,
  Building,
  Palette,
  Code,
  ChevronDown,
  Upload,
  X,
  Copy,
  RefreshCw,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";
import { VideoGuideButton } from "@/components/common/VideoGuideButton";

const colorOptions = [
  "#000000",
  "#3B82F6",
  "#F97316",
  "#EAB308",
  "#84CC16",
  "#22C55E",
  "#15803D",
  "#0F766E",
  "#4ADE80",
  "#60A5FA",
  "#DC2626",
  "#991B1B",
  "#EC4899",
  "#9333EA",
  "#581C87",
  "#A855F7",
  "#6B7280",
];

export function WhitelabelSettings() {
  const [colorMode, setColorMode] = useState<"presets" | "custom">("presets");
  const [domain, setDomain] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [websiteTitle, setWebsiteTitle] = useState("");
  const [customCss, setCustomCss] = useState("");
  const [favicon, setFavicon] = useState<string | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [logo, setLogo] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  // Domain connection states
  const [newDomain, setNewDomain] = useState("");
  const [dnsInstructions, setDnsInstructions] = useState<any[]>([]);
  const [domainInfo, setDomainInfo] = useState<any>(null);
  const [platformSubdomain, setPlatformSubdomain] = useState("");
  const [showPlatformSubdomainEdit, setShowPlatformSubdomainEdit] =
    useState(false);
  const [showAddDomain, setShowAddDomain] = useState(false);
  const [platformSubdomainError, setPlatformSubdomainError] = useState("");
  const [domainConfig, setDomainConfig] = useState<any>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [showDnsInstructions, setShowDnsInstructions] = useState(false);

  // Get brand color from context for real-time updates
  const { brandColor, updatePreview, resetPreview } = useWhitelabelSettings();

  // Fetch branding data
  const { data: brandingData, isLoading, error } = useWhitelabelSettingsAPI();
  const updateSettingsMutation = useUpdateWhitelabelSettings();
  const { success, error: showError } = useToastContext();

  // Domain management hook
  const {
    connectDomain,
    getDomainStatus,
    getDomainConfig,
    disconnectDomain,
    getDomainInfo,
    updatePlatformSubdomain,
    loading: domainLoading,
    error: domainError,
  } = useDomains();

  // Favicon upload hook
  const uploadFaviconMutation = useUploadFavicon();

  // Logo upload hook
  const uploadLogoMutation = useUploadLogo();

  // Update local state when data is fetched
  useEffect(() => {
    if (brandingData?.data?.agency) {
      const agency = brandingData.data.agency;
      const branding = agency.branding;

      setDomain(agency.customDomain || "");
      setCompanyName(branding?.companyName || "");
      setWebsiteTitle(branding?.websiteTitle || "");
      setFavicon(branding?.favicon || null);
      setLogo(branding?.logo || null);
      setCustomCss(branding?.customCss || "");
    }
  }, [brandingData]);

  // Fetch domain information
  useEffect(() => {
    const fetchDomainInfo = async () => {
      try {
        const info = await getDomainInfo();
        if (info) {
          setDomainInfo(info);
          if (info.platformDomain) {
            const subdomain = info.platformDomain.split(".")[0];
            setPlatformSubdomain(subdomain);
          }
        }
      } catch (error) {
        console.error("Failed to fetch domain info:", error);
      }
    };
    fetchDomainInfo();
  }, []);

  // Fetch domain configuration when domain info is loaded
  useEffect(() => {
    if (domainInfo?.currentDomain?.domain) {
      fetchDomainConfig(domainInfo.currentDomain.domain);
    }
  }, [domainInfo?.currentDomain?.domain]);

  // All the existing handler functions remain the same
  const handleLaunchDomain = () => {
    if (domain) {
      const url = domain.startsWith("http") ? domain : `https://${domain}`;
      window.open(url, "_blank");
    }
  };

  const handleColorClick = (color: string) => {
    updatePreview({ primaryColor: color });
  };

  const handleFaviconUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        showError("Please select an image file");
        return;
      }
      if (file.size > 1024 * 1024) {
        showError("Favicon must be less than 1MB");
        return;
      }
      setFaviconFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setFavicon(e.target?.result as string);
      };
      reader.readAsDataURL(file);
      try {
        const result = await uploadFaviconMutation.mutateAsync({ file });
        setFavicon(result.data.favicon);
        success("Favicon uploaded successfully!");
      } catch (error: any) {
        showError(error.message || "Failed to upload favicon");
        setFavicon(null);
        setFaviconFile(null);
      }
    }
  };

  const handleRemoveFavicon = () => {
    setFavicon(null);
    setFaviconFile(null);
  };

  const handleLogoUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        showError("Please select an image file");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showError("Logo must be less than 5MB");
        return;
      }
      setLogoFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setLogo(e.target?.result as string);
      };
      reader.readAsDataURL(file);
      try {
        const result = await uploadLogoMutation.mutateAsync({ file });
        setLogo(result.data.logo);
        success("Logo uploaded successfully!");
      } catch (error: any) {
        showError(error.message || "Failed to upload logo");
        setLogo(null);
        setLogoFile(null);
      }
    }
  };

  const handleRemoveLogo = () => {
    setLogo(null);
    setLogoFile(null);
  };

  const handleConnectDomain = async () => {
    if (!newDomain.trim()) {
      showError("Please enter a domain");
      return;
    }
    try {
      const result = await connectDomain(newDomain.trim());
      if (result) {
        setDnsInstructions([result.dnsInstructions]);
        setNewDomain("");
        setShowAddDomain(false);
        success(
          "Domain connected successfully! Please configure your DNS settings."
        );
        const info = await getDomainInfo();
        if (info) {
          setDomainInfo(info);
        }
      }
    } catch (error: any) {
      showError(error.message || "Failed to connect domain");
    }
  };

  const handleCheckDomainStatus = async (domain: string) => {
    try {
      const status = await getDomainStatus(domain);
      if (status) {
        if (status.status === "active") {
          success(`${domain} is now active!`);
        } else {
          showError(
            `${domain} is still pending. Please check your DNS configuration.`
          );
        }
      }
    } catch (error: any) {
      showError(error.message || "Failed to check domain status");
    }
  };

  const fetchDomainConfig = async (domain: string) => {
    try {
      setConfigLoading(true);
      const config = await getDomainConfig(domain);
      if (config) {
        setDomainConfig(config);
        setDnsInstructions(config.instructions);
      }
    } catch (error: any) {
      console.error("Failed to fetch domain config:", error);
    } finally {
      setConfigLoading(false);
    }
  };

  const handleRefreshDomain = async (domain: string) => {
    try {
      await fetchDomainConfig(domain);
      success(`${domain} status refreshed!`);
    } catch (error: any) {
      showError(error.message || "Failed to refresh domain");
    }
  };

  const handleDisconnectDomain = async (domain: string) => {
    try {
      const result = await disconnectDomain(domain);
      if (result) {
        success(`Domain ${domain} disconnected successfully`);
        const info = await getDomainInfo();
        if (info) {
          setDomainInfo(info);
          if (info.platformDomain) {
            const subdomain = info.platformDomain.split(".")[0];
            setPlatformSubdomain(subdomain);
          }
        }
      }
    } catch (error: any) {
      showError(error.message || "Failed to disconnect domain");
    }
  };

  const handleUpdatePlatformSubdomain = async () => {
    if (!platformSubdomain.trim()) {
      showError("Please enter a subdomain");
      return;
    }
    setPlatformSubdomainError("");
    try {
      const result = await updatePlatformSubdomain(platformSubdomain.trim());
      if (result) {
        success("Platform subdomain updated successfully!");
        setShowPlatformSubdomainEdit(false);
        const info = await getDomainInfo();
        if (info) {
          setDomainInfo(info);
          if (info.platformDomain) {
            const subdomain = info.platformDomain.split(".")[0];
            setPlatformSubdomain(subdomain);
          }
        }
      } else {
        const errorMessage =
          domainError || "Failed to update platform subdomain";
        setPlatformSubdomainError(errorMessage);
        showError(errorMessage);
      }
    } catch (error: any) {
      const errorMessage =
        error.message || "Failed to update platform subdomain";
      setPlatformSubdomainError(errorMessage);
      showError(errorMessage);
    }
  };

  const handleSaveAllSettings = async () => {
    try {
      await updateSettingsMutation.mutateAsync({
        websiteTitle,
        brandColor,
        favicon: favicon,
        customCss,
        customDomain: domain,
        branding: {
          companyName: companyName || undefined,
          logo: logo || undefined,
        },
      });
      success("All settings saved successfully!");
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to save settings");
      showError(errorMessage);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
          <span className="text-lg text-gray-600">Loading settings...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-500 mb-2">Failed to load settings</p>
          <p className="text-sm text-gray-600">{String(error)}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-8">
      <div className="flex justify-end">
        <VideoGuideButton guideTitle="Whitelabel The App" variant="outline" label="Whitelabel Guide" />
      </div>
      {/* Domain Management Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <Globe className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Domain Management</h2>
        </div>

        {/* Platform Domain */}
        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <Label className="text-sm font-medium text-gray-700">
              Platform Domain
            </Label>
            <p className="text-sm text-gray-500 mt-1">
              {domainInfo?.platformDomain || "Loading..."}
               {domainInfo?.platformDomain && <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  window.open(`https://${domainInfo?.platformDomain}`, "_blank")
                }
                className="text-gray-600 hover:text-gray-900"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>}
            </p>
          </div>
          <div className="flex-1 flex justify-end">
            <Button
              variant="outline"
              onClick={() =>
                setShowPlatformSubdomainEdit(!showPlatformSubdomainEdit)
              }
            >
              Edit Subdomain
            </Button>
          </div>
        </div>

        {/* Platform Subdomain Edit */}
        {showPlatformSubdomainEdit && (
          <div className="bg-gray-50 p-4 rounded-lg space-y-4">
            <div className="flex gap-3">
              <Input
                type="text"
                placeholder="Enter subdomain (e.g., myagency)"
                className="flex-1"
                value={platformSubdomain}
                onChange={(e) => setPlatformSubdomain(e.target.value)}
                disabled={domainLoading}
              />
              <Button
                onClick={handleUpdatePlatformSubdomain}
                disabled={!platformSubdomain.trim() || domainLoading}
                className="bg-primary-500 hover:bg-primary-600"
              >
                {domainLoading ? "Updating..." : "Update"}
              </Button>
            </div>
            {platformSubdomainError && (
              <p className="text-sm text-red-600">{platformSubdomainError}</p>
            )}
            <p className="text-xs text-gray-600">
              • Use only lowercase letters, numbers, and hyphens
            </p>
          </div>
        )}

        {/* Custom Domain */}
        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <Label className="text-sm font-medium text-gray-700">
              Custom Domain
            </Label>
            <p className="text-sm text-gray-500 mt-1">
              {domainInfo?.currentDomain
                ? domainInfo.currentDomain.domain
                : "No custom domain connected"}
            </p>
          </div>
          <div className="flex-1 flex justify-end">
            {!domainInfo?.currentDomain ? (
              <Button
                onClick={() => setShowAddDomain(!showAddDomain)}
                className="bg-primary-500 hover:bg-primary-600"
              >
                Add Domain
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    handleRefreshDomain(domainInfo.currentDomain.domain)
                  }
                  disabled={domainLoading || configLoading}
                >
                  {domainLoading || configLoading ? "Checking..." : "Refresh"}
                </Button>
                <Button
                  variant="destructive"
                  onClick={() =>
                    handleDisconnectDomain(domainInfo.currentDomain.domain)
                  }
                  disabled={domainLoading}
                >
                  Disconnect
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Add Domain Form */}
        {showAddDomain && (
          <div className="bg-gray-50 p-4 rounded-lg space-y-4">
            <div className="flex gap-3">
              <Input
                type="text"
                placeholder="Enter domain (e.g., portal.yourcompany.com)"
                className="flex-1"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                disabled={domainLoading}
              />
              <Button
                onClick={handleConnectDomain}
                disabled={!newDomain.trim() || domainLoading}
                className="bg-primary-500 hover:bg-primary-600"
              >
                {domainLoading ? "Connecting..." : "Connect"}
              </Button>
            </div>
            {domainError && (
              <p className="text-sm text-red-600">{domainError}</p>
            )}
          </div>
        )}

        {/* DNS Instructions for misconfigured domains */}
        {domainConfig?.misconfigured && dnsInstructions.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <span className="text-sm font-medium text-amber-800">
                Domain configuration required
              </span>
            </div>
            <button
              onClick={() => setShowDnsInstructions(!showDnsInstructions)}
              className="flex items-center gap-2 text-sm text-amber-700 hover:text-amber-800"
            >
              <span>View DNS instructions</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  showDnsInstructions ? "rotate-180" : ""
                }`}
              />
            </button>
            {showDnsInstructions && (
              <div className="mt-4 space-y-4">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-amber-200">
                    <thead>
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-amber-700 uppercase">
                          Type
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-amber-700 uppercase">
                          Name
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-amber-700 uppercase">
                          Value
                        </th>
                        <th className="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-200">
                      {dnsInstructions.map((instruction, index) => (
                        <tr key={index}>
                          <td className="px-3 py-2 text-sm font-medium text-amber-900">
                            {instruction.type}
                          </td>
                          <td className="px-3 py-2 text-sm text-amber-900 font-mono">
                            {instruction.name}
                          </td>
                          <td className="px-3 py-2 text-sm text-amber-900 font-mono break-all">
                            {instruction.value}
                          </td>
                          <td className="px-3 py-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                navigator.clipboard.writeText(instruction.value)
                              }
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Website Title & Favicon Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <Image className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Website Title & Favicon</h2>
        </div>

        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <Label className="text-sm font-medium text-gray-700">
              Website Title
            </Label>
          </div>
          <div className="flex-1">
            <Input
              type="text"
              placeholder="Enter website title (e.g., My Agency Dashboard)"
              value={websiteTitle}
              onChange={(e) => setWebsiteTitle(e.target.value)}
            />
            <div className="flex justify-between items-center text-xs mt-1">
              <span
                className={
                  websiteTitle.length > 60 ? "text-red-500" : "text-gray-500"
                }
              >
                {websiteTitle.length}/60 characters
              </span>
              {websiteTitle.length > 60 && (
                <span className="text-red-500">Too long</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <Label className="text-sm font-medium text-gray-700">Favicon</Label>
          </div>
          <div className="flex-1 flex justify-end gap-3">
            <input
              type="file"
              accept="image/*"
              onChange={handleFaviconUpload}
              className="hidden"
              id="favicon-upload"
              disabled={uploadFaviconMutation.isPending}
            />
            <label htmlFor="favicon-upload">
              <Button
                variant="outline"
                disabled={uploadFaviconMutation.isPending}
                asChild
              >
                <span>
                  <Upload className="h-4 w-4 mr-2" />
                  {uploadFaviconMutation.isPending
                    ? "Uploading..."
                    : "Upload Favicon"}
                </span>
              </Button>
            </label>
            {favicon && (
              <Button
                variant="outline"
                onClick={handleRemoveFavicon}
                className="text-red-600 hover:text-red-700"
              >
                <X className="h-4 w-4 mr-2" />
                Remove
              </Button>
            )}
          </div>
        </div>

        {/* Browser Preview */}
        {(websiteTitle || favicon) && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-sm font-medium text-gray-700 mb-3">
              Browser Tab Preview
            </p>
            <div className="flex items-center gap-2 p-2 bg-white rounded border">
              {favicon ? (
                <img src={favicon} alt="Favicon" className="w-4 h-4 rounded" />
              ) : (
                <div className="w-4 h-4 rounded bg-primary-500"></div>
              )}
              <span className="text-sm font-medium text-gray-900 truncate">
                {websiteTitle || "CallBrain"}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Company Name Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <Building className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Company Name</h2>
        </div>

        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <Label className="text-sm font-medium text-gray-700">
              Company Name
            </Label>
          </div>
          <div className="flex-1">
            <Input
              type="text"
              placeholder="Enter your company name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
            <div className="flex justify-between items-center text-xs mt-1">
              <span
                className={
                  companyName.length > 50 ? "text-red-500" : "text-gray-500"
                }
              >
                {companyName.length}/50 characters
              </span>
              {companyName.length > 50 && (
                <span className="text-red-500">Too long</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Logo Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <Image className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Logo</h2>
        </div>

        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <Label className="text-sm font-medium text-gray-700">
              Company Logo
            </Label>
          </div>
          <div className="flex-1 flex justify-end gap-3">
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
              id="logo-upload"
              disabled={uploadLogoMutation.isPending}
            />
            <label htmlFor="logo-upload">
              <Button
                variant="outline"
                disabled={uploadLogoMutation.isPending}
                asChild
              >
                <span>
                  <Upload className="h-4 w-4 mr-2" />
                  {uploadLogoMutation.isPending
                    ? "Uploading..."
                    : "Upload Logo"}
                </span>
              </Button>
            </label>
            {logo && (
              <Button
                variant="outline"
                onClick={handleRemoveLogo}
                className="text-red-600 hover:text-red-700"
              >
                <X className="h-4 w-4 mr-2" />
                Remove
              </Button>
            )}
          </div>
        </div>

        {/* Logo Preview */}
        {logo && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-sm font-medium text-gray-700 mb-3">
              Logo Preview
            </p>
            <div className="flex justify-center">
              <img
                src={logo}
                alt="Company Logo"
                className="max-w-32 max-h-32 object-contain"
              />
            </div>
          </div>
        )}
      </div>

      {/* Brand Color Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <Palette className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Brand Color</h2>
        </div>

        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <Label className="text-sm font-medium text-gray-700">
              Primary Color
            </Label>
          </div>
          <div className="flex-1 flex">
            <div className="space-y-4">
              {/* Color Mode Toggle */}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setColorMode("presets")}
                  className={cn(
                    "min-w-[80px]", // Fixed width to prevent shifting
                    colorMode === "presets"
                      ? "bg-primary-500 text-on-primary border-primary-500 hover:bg-primary-600"
                      : "hover:bg-gray-50"
                  )}
                >
                  Presets
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setColorMode("custom")}
                  className={cn(
                    "min-w-[80px]", // Fixed width to prevent shifting
                    colorMode === "custom"
                      ? "bg-primary-500 text-on-primary border-primary-500 hover:bg-primary-600"
                      : "hover:bg-gray-50"
                  )}
                >
                  Custom
                </Button>
              </div>

              {/* Color Selection */}
              {colorMode === "presets" ? (
                <div className="grid grid-cols-6 gap-2">
                  {colorOptions.map((color) => (
                    <button
                      key={color}
                      onClick={() => handleColorClick(color)}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${
                        brandColor === color
                          ? "border-black scale-110"
                          : "border-gray-300 hover:border-gray-400"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => handleColorClick(e.target.value)}
                    className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                  />
                  <span className="text-sm text-gray-600">{brandColor}</span>
                </div>
              )}

              <Button
                variant="ghost"
                size="sm"
                onClick={resetPreview}
                className="text-gray-500 hover:text-gray-700"
              >
                Reset to saved
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Custom CSS Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <Code className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Custom CSS</h2>
        </div>

        <div className="space-y-4">
          <Label className="text-sm font-medium text-gray-700">
            Custom CSS Code
          </Label>
          <textarea
            value={customCss}
            onChange={(e) => setCustomCss(e.target.value)}
            placeholder="Enter custom CSS here..."
            className="w-full h-32 p-3 border border-gray-300 rounded-lg resize-none focus:border-primary-500 focus:ring-primary-500"
          />
        </div>
      </div>

      {/* Save Button */}
      <div className="pt-6 border-t border-gray-200">
        <Button
          onClick={handleSaveAllSettings}
          disabled={updateSettingsMutation.isPending}
          className="bg-primary-500 hover:bg-primary-600"
        >
          {updateSettingsMutation.isPending
            ? "Saving All Settings..."
            : "Save All Settings"}
        </Button>
      </div>
    </div>
  );
}
