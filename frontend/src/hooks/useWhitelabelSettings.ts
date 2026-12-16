import { useState, useEffect } from "react";
import {
  useWhitelabelSettings as useWhitelabelSettingsQuery,
  useUpdateWhitelabelSettings,
  useVerifyDomain,
  useCompleteDomainVerification,
} from "@/hooks/api/useWhitelabelSettings";
import type { WhitelabelSettings } from "@/types/whitelabel";

interface UseWhitelabelSettingsReturn {
  settings: WhitelabelSettings;
  loading: boolean;
  error: string | null;
  updateSettings: (newSettings: Partial<WhitelabelSettings>) => Promise<void>;
  saveSettings: () => Promise<void>;
  resetSettings: () => void;
  verifyDomain: (domain: string) => Promise<any>;
  completeDomainVerification: (domain: string) => Promise<any>;
}

const defaultSettings: WhitelabelSettings = {
  customDomain: "",
  websiteTitle: "",
  favicon: null,
  primaryColor: "#0ea6e9",
  secondaryColor: "#1F2937",
  theme: "light",
  companyName: "",
  connectedDomain: null,
};

export const useWhitelabelSettings = (): UseWhitelabelSettingsReturn => {
  const [settings, setSettings] = useState<WhitelabelSettings>(defaultSettings);
  const [error, setError] = useState<string | null>(null);

  // Use React Query hooks
  const {
    data: whitelabelData,
    isLoading: loading,
    error: queryError,
  } = useWhitelabelSettingsQuery();

  const updateWhitelabelMutation = useUpdateWhitelabelSettings();
  const verifyDomainMutation = useVerifyDomain();
  const completeDomainVerificationMutation = useCompleteDomainVerification();

  // Update local state when query data changes
  useEffect(() => {
    if (whitelabelData?.data?.agency) {
      const agency = whitelabelData.data.agency;
      setSettings({
        customDomain: agency.customDomain || "",
        websiteTitle: agency.branding?.companyName || "",
        favicon: agency.branding?.logo || null,
        primaryColor: agency.branding?.primaryColor || "#0ea6e9",
        secondaryColor: agency.branding?.secondaryColor || "#1F2937",
        theme: agency.branding?.theme || "light",
        companyName: agency.branding?.companyName || "",
        connectedDomain: agency.connectedDomain || null,
      });
    }
  }, [whitelabelData]);

  // Handle query errors
  useEffect(() => {
    if (queryError) {
      setError(queryError.message || "Failed to load settings");
    } else {
      setError(null);
    }
  }, [queryError]);

  const updateSettings = async (newSettings: Partial<WhitelabelSettings>) => {
    setSettings((prev) => ({ ...prev, ...newSettings }));
  };

  const saveSettings = async () => {
    try {
      setError(null);

      await updateWhitelabelMutation.mutateAsync({
        branding: {
          companyName: settings.websiteTitle,
          logo: settings.favicon,
          primaryColor: settings.primaryColor,
          secondaryColor: settings.secondaryColor,
          theme: settings.theme,
        },
        customDomain: settings.customDomain,
        connectedDomain: settings.connectedDomain,
      });
    } catch (err: any) {
      setError(err.message || "Failed to save settings");
      throw err;
    }
  };

  const resetSettings = () => {
    setSettings(defaultSettings);
    setError(null);
  };

  const verifyDomain = async (domain: string) => {
    try {
      return await verifyDomainMutation.mutateAsync({ domain });
    } catch (err: any) {
      setError(err.message || "Failed to verify domain");
      throw err;
    }
  };

  const completeDomainVerification = async (domain: string) => {
    try {
      return await completeDomainVerificationMutation.mutateAsync({ domain });
    } catch (err: any) {
      setError(err.message || "Failed to complete domain verification");
      throw err;
    }
  };

  return {
    settings,
    loading,
    error,
    updateSettings,
    saveSettings,
    resetSettings,
    verifyDomain,
    completeDomainVerification,
  };
};
