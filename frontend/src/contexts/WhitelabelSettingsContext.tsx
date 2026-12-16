"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useWhitelabelSettings as useWhitelabelSettingsAPI } from "@/hooks/api/useWhitelabelSettings";
import { useAuth } from "./AuthContext";

// Complete branding interface
interface WhitelabelBranding {
  companyName?: string | null;
  logo?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  theme?: string;
  favicon?: string | null;
  websiteTitle?: string | null;
  loginLogo?: string | null;
  customCss?: string | null;
  loaderType?: string;
  loaderSize?: string;
}

interface WhitelabelAgency {
  id: string;
  email: string;
  customDomain?: string | null;
  connectedDomain?: string | null;
  branding: WhitelabelBranding;
  // Add other properties that might exist in the API response
  [key: string]: any;
}

interface AccessControl {
  allowedRoles?: string[];
  isPlatformDomain?: boolean;
  agencyId?: string;
}

interface WhitelabelSettings {
  domain?: string;
  agency: WhitelabelAgency;
  accessControl?: AccessControl;
}

interface WhitelabelSettingsContextType {
  // Data
  settings: WhitelabelSettings | null;
  isLoading: boolean;
  error: string | null;

  // Convenience getters
  brandColor: string;
  companyName: string;
  favicon: string;
  logo: string;
  websiteTitle: string;
  customCss: string;
  loaderType: string;
  loaderSize: string;

  // State
  isAgencyBranded: boolean;

  // Preview functionality
  previewSettings: Partial<WhitelabelBranding> | null;
  updatePreview: (updates: Partial<WhitelabelBranding>) => void;
  resetPreview: () => void;

  // Methods
  refetch: () => void;
}

const WhitelabelSettingsContext =
  createContext<WhitelabelSettingsContextType | null>(null);

export const useWhitelabelSettings = () => {
  const context = useContext(WhitelabelSettingsContext);
  if (!context) {
    throw new Error(
      "useWhitelabelSettings must be used within a WhitelabelSettingsProvider"
    );
  }
  return context;
};

interface WhitelabelSettingsProviderProps {
  children: React.ReactNode;
  initialSettings?: WhitelabelSettings;
}

export const WhitelabelSettingsProvider: React.FC<
  WhitelabelSettingsProviderProps
> = ({ children, initialSettings }) => {
  const [settings, setSettings] = useState<WhitelabelSettings | null>(
    initialSettings || null
  );
  const [previewSettings, setPreviewSettings] =
    useState<Partial<WhitelabelBranding> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { state: authState } = useAuth();

  // Fetch whitelabel settings from API
  const {
    data: apiData,
    isLoading: apiLoading,
    error: apiError,
    refetch: apiRefetch,
  } = useWhitelabelSettingsAPI({
    enabled: authState.isAuthenticated && authState.user?.role === "agency",
  });

  // Set initial settings and CSS variables immediately
  useEffect(() => {
    if (initialSettings?.agency?.branding) {
      setSettings(initialSettings);
      applyBrandingToCSS(initialSettings.agency.branding);
    }
  }, [initialSettings]);

  // Update from API data
  useEffect(() => {
    setIsLoading(apiLoading);
    setError(apiError?.message || null);

    if (apiData?.data?.agency?.branding) {
      setSettings(apiData.data);
      applyBrandingToCSS(apiData.data.agency.branding);
    }
  }, [apiData, apiLoading, apiError]);

  // Apply branding to CSS variables with complete color palette
  const applyBrandingToCSS = (branding: WhitelabelBranding) => {
    if (branding.primaryColor) {
      // Convert hex to RGB
      const hex = branding.primaryColor.replace("#", "");
      const r = parseInt(hex.substr(0, 2), 16);
      const g = parseInt(hex.substr(2, 2), 16);
      const b = parseInt(hex.substr(4, 2), 16);

      // Generate complete color palette (50-900)
      const colorPalette = generateColorPalette(r, g, b);

      // Set primary color palette for Tailwind v4
      Object.entries(colorPalette).forEach(([shade, rgb]) => {
        document.documentElement.style.setProperty(
          `--color-primary-${shade}`,
          rgb
        );
      });

      // Set base primary color
      document.documentElement.style.setProperty(
        "--color-primary",
        `${r}, ${g}, ${b}`
      );

      // Set on-primary color (for text on primary backgrounds)
      // Use threshold of 0.52 to prefer white text for medium-brightness colors
      // Default primary color (#0ea6e9) has luminance ~0.50, so it will use white
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const onPrimary = luminance >= 0.52 ? "0, 0, 0" : "255, 255, 255";
      document.documentElement.style.setProperty(
        "--color-on-primary",
        onPrimary
      );
    }

    if (branding.customCss && authState.user?.role === 'client') {
      const styleId = "whitelabel-custom-css";
      let styleElement = document.getElementById(styleId) as HTMLStyleElement;
      if (!styleElement) {
        styleElement = document.createElement("style");
        styleElement.id = styleId;
        document.head.appendChild(styleElement);
      }
      styleElement.textContent = branding.customCss;
    }
  };

  // Generate complete color palette from base color using HSL
  const generateColorPalette = (
    r: number,
    g: number,
    b: number
  ): Record<string, string> => {
    const palette: Record<string, string> = {};

    // Convert RGB to HSL
    const rgbToHsl = (r: number, g: number, b: number) => {
      r /= 255;
      g /= 255;
      b /= 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      let h = 0,
        s = 0,
        l = (max + min) / 2;

      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r:
            h = (g - b) / d + (g < b ? 6 : 0);
            break;
          case g:
            h = (b - r) / d + 2;
            break;
          case b:
            h = (r - g) / d + 4;
            break;
        }
        h /= 6;
      }
      return [h * 360, s * 100, l * 100];
    };

    // Convert HSL to RGB
    const hslToRgb = (h: number, s: number, l: number) => {
      h /= 360;
      s /= 100;
      l /= 100;
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
      const m = l - c / 2;
      let r = 0,
        g = 0,
        b = 0;

      if (h < 1 / 6) {
        r = c;
        g = x;
        b = 0;
      } else if (h < 2 / 6) {
        r = x;
        g = c;
        b = 0;
      } else if (h < 3 / 6) {
        r = 0;
        g = c;
        b = x;
      } else if (h < 4 / 6) {
        r = 0;
        g = x;
        b = c;
      } else if (h < 5 / 6) {
        r = x;
        g = 0;
        b = c;
      } else {
        r = c;
        g = 0;
        b = x;
      }

      return [
        Math.round((r + m) * 255),
        Math.round((g + m) * 255),
        Math.round((b + m) * 255),
      ];
    };

    // Get base HSL values
    const [h, s, l] = rgbToHsl(r, g, b);

    // Define lightness values for each shade
    const lightnessValues = {
      50: 97, // Very light
      100: 94, // Light
      200: 87, // Lighter
      300: 80, // Light
      400: 73, // Medium light
      500: l, // Base color (your selected color)
      600: Math.max(l - 10, 20), // Medium dark
      700: Math.max(l - 20, 15), // Dark
      800: Math.max(l - 30, 10), // Darker
      900: Math.max(l - 40, 5), // Very dark
    };

    // Generate shades
    Object.entries(lightnessValues).forEach(([shade, lightness]) => {
      const [newR, newG, newB] = hslToRgb(h, s, lightness);
      palette[shade] = `${newR}, ${newG}, ${newB}`;
    });

    return palette;
  };

  // Preview functionality
  const updatePreview = (updates: Partial<WhitelabelBranding>) => {
    setPreviewSettings((prev) => ({ ...prev, ...updates }));

    // Apply preview to CSS immediately
    const currentBranding = settings?.agency?.branding || {};
    const previewBranding = { ...currentBranding, ...updates };
    applyBrandingToCSS(previewBranding);
  };

  const resetPreview = () => {
    setPreviewSettings(null);
    if (settings?.agency?.branding) {
      applyBrandingToCSS(settings.agency.branding);
    }
  };

  // Use preview settings if available, otherwise use saved settings
  const effectiveBranding = previewSettings
    ? { ...settings?.agency?.branding, ...previewSettings }
    : settings?.agency?.branding;

  // Convenience getters
  const brandColor = effectiveBranding?.primaryColor || "#000000";
  const companyName = effectiveBranding?.companyName || "";
  const favicon = effectiveBranding?.favicon || "";
  const logo = effectiveBranding?.logo || "";
  const websiteTitle = effectiveBranding?.websiteTitle || "";
  const customCss = effectiveBranding?.customCss || "";
  const loaderType = effectiveBranding?.loaderType || "infinity";
  const loaderSize = effectiveBranding?.loaderSize || "md";
  const isAgencyBranded = !!effectiveBranding?.primaryColor;

  const value: WhitelabelSettingsContextType = {
    settings,
    isLoading,
    error,
    brandColor,
    companyName,
    favicon,
    logo,
    websiteTitle,
    customCss,
    loaderType,
    loaderSize,
    isAgencyBranded,
    previewSettings,
    updatePreview,
    resetPreview,
    refetch: apiRefetch,
  };

  return (
    <WhitelabelSettingsContext.Provider value={value}>
      {children}
    </WhitelabelSettingsContext.Provider>
  );
};
