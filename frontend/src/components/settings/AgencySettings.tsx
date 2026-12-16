"use client";

import { useState, useEffect } from "react";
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
import {
  useWhitelabelSettings as useWhitelabelSettingsAPI,
  useUpdateWhitelabelSettings,
} from "@/hooks/api/useWhitelabelSettings";
import { useToastContext } from "@/providers/ToastProvider";
import { Upload, Loader2, Save } from "lucide-react";

export function AgencySettings() {
  const { data: brandingData, isLoading } = useWhitelabelSettingsAPI();
  const updateSettingsMutation = useUpdateWhitelabelSettings();
  const { success, error: showError } = useToastContext();

  const [companyName, setCompanyName] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  // Update local state when data is fetched
  useEffect(() => {
    if (brandingData?.data?.agency) {
      const agency = brandingData.data.agency;
      const branding = agency.branding;
      setCompanyName(branding?.companyName || "");
      setLogo(branding?.logo || null);
    }
  }, [brandingData]);

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setLogoFile(file);
      // Create a preview URL for the logo
      const reader = new FileReader();
      reader.onload = (e) => {
        setLogo(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setLogo("");
    setLogoFile(null);
  };

  const handleSave = async () => {
    try {
      // Update whitelabel settings with company name and logo
      await updateSettingsMutation.mutateAsync({
        companyName,
        logo,
        // Keep other existing settings
        websiteTitle: brandingData?.data?.agency?.branding?.websiteTitle || "",
        favicon: brandingData?.data?.agency?.branding?.favicon || null,
        brandColor:
          brandingData?.data?.agency?.branding?.brandColor || "#000000",
        customCss: brandingData?.data?.agency?.branding?.customCss || "",
      });
      success("Agency settings updated successfully");
    } catch (err: any) {
      showError(err.message || "Failed to update agency settings");
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>Agency Settings</CardTitle>
            <CardDescription>
              Manage your agency account and preferences
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
              <span className="ml-2 text-gray-600">Loading settings...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Agency Name Section */}
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Agency Name</h3>
          <p className="text-sm text-gray-600 mt-1">
            Your agency's name that will be displayed throughout the platform.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Agency Name
            </label>
            <Input
              type="text"
              placeholder="Enter your agency name (e.g., Dental Agency)"
              className="w-full"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>

          <div className="text-sm text-gray-600">
            <p>
              • This name will be displayed in the sidebar and throughout the
              platform
            </p>
            <p>• Used for branding and identification</p>
            <p>• Leave empty to use a generic name</p>
          </div>

          {/* Character count and validation */}
          <div className="flex justify-between items-center text-xs">
            <span
              className={`${
                companyName.length > 50 ? "text-red-500" : "text-gray-500"
              }`}
            >
              {companyName.length}/50 characters
            </span>
            {companyName.length > 50 && (
              <span className="text-red-500">Name too long</span>
            )}
          </div>
          {!companyName && (
            <div className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded">
              Using default name
            </div>
          )}
        </div>
      </div>

      {/* Logo Section */}
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Logo</h3>
          <p className="text-sm text-gray-600 mt-1">
            Upload your company logo that will be displayed in the sidebar and
            throughout the platform.
          </p>
        </div>

        <div className="flex items-start space-x-8">
          <div className="flex-1 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Upload Logo
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                  id="logo-upload"
                />
                <label
                  htmlFor="logo-upload"
                  className="px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50 transition-colors"
                >
                  Choose File
                </label>
                {logo && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRemoveLogo}
                    className="text-red-600 hover:text-red-700"
                  >
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Recommended: PNG, JPG, or SVG format, max 5MB
              </p>
            </div>

            <div className="text-sm text-gray-600">
              <p>• Logo appears in the sidebar and throughout the platform</p>
              <p>• Used for branding and identification</p>
              <p>• Leave empty to use text-based company name</p>
            </div>

            {/* Logo Status */}
            <div className="text-xs text-gray-500">
              {logo ? (
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Custom logo uploaded</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                  <span>Using text-based name</span>
                </div>
              )}
            </div>
          </div>

          {/* Logo Preview */}
          <div className="w-80 border border-gray-200 rounded-lg bg-white overflow-hidden">
            <div className="bg-gray-100 px-4 py-2 border-b border-gray-200">
              <p className="text-sm font-medium text-gray-700 mb-2">
                Logo Preview
              </p>
            </div>
            <div className="p-6">
              {logo ? (
                <div className="space-y-4">
                  <div className="flex justify-center">
                    <img
                      src={logo}
                      alt="Company Logo"
                      className="max-w-full max-h-32 object-contain"
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-gray-900">
                      {companyName || "Agency Name"}
                    </p>
                    <p className="text-xs text-gray-500">
                      Logo uploaded successfully
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-center">
                  <div className="w-16 h-16 mx-auto rounded-full bg-gray-100 flex items-center justify-center">
                    <span className="text-2xl text-gray-400">
                      {companyName ? companyName.charAt(0).toUpperCase() : "A"}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {companyName || "Agency Name"}
                    </p>
                    <p className="text-xs text-gray-500">No logo uploaded</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="pt-4">
        <Button
          onClick={handleSave}
          disabled={updateSettingsMutation.isPending}
          className="bg-primary-500 hover:bg-primary-600"
        >
          {updateSettingsMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
