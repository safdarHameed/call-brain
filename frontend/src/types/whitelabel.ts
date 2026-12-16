// Whitelabel Settings Types
export interface WhitelabelSettings {
  agencyId: string;
  favicon: string | null;
  websiteTitle: string;
  loginLogo: string | null;
  brandColor: string;
  customCss: string;
  loaderType: "infinity" | "spinner" | "dots" | "ring" | "ball" | "bars";
  loaderSize: "xs" | "sm" | "md" | "lg";
  customDomain?: string;
  connectedDomain?: string;
  companyName?: string;
}

export interface WhitelabelSettingsResponse {
  success: boolean;
  data: {
    agency: {
      id: string;
      email: string;
      customDomain: string | null;
      connectedDomain: string | null;
      branding: {
        companyName: string | null;
        logo: string | null;
        primaryColor: string;
        secondaryColor: string;
        theme: string;
        favicon: string | null;
        websiteTitle: string | null;
        loginLogo: string | null;
        customCss: string | null;
        loaderType: string;
        loaderSize: string;
      };
      selectedProvider: string | null;
      stripeAccountId: string | null;
      stripeAccountStatus: string | null;
      stripeChargesEnabled: boolean;
      stripePayoutsEnabled: boolean;
    };
  };
  message: string;
}

export interface UpdateWhitelabelSettingsRequest {
  favicon?: string | null;
  websiteTitle?: string;
  loginLogo?: string | null;
  brandColor?: string;
  customCss?: string;
  loaderType?: "infinity" | "spinner" | "dots" | "ring" | "ball" | "bars";
  loaderSize?: "xs" | "sm" | "md" | "lg";
  customDomain?: string;
  connectedDomain?: string;
  branding?: {
    companyName?: string;
    logo?: string;
    primaryColor?: string;
    secondaryColor?: string;
    theme?: string;
  };
}

export interface UpdateWhitelabelSettingsResponse {
  success: boolean;
  data: {
    agency: {
      id: string;
      email: string;
      customDomain: string | null;
      connectedDomain: string | null;
      branding: {
        companyName: string | null;
        logo: string | null;
        primaryColor: string;
        secondaryColor: string;
        theme: string;
        favicon: string | null;
        websiteTitle: string | null;
        loginLogo: string | null;
        customCss: string | null;
        loaderType: string;
        loaderSize: string;
      };
      selectedProvider: string | null;
      stripeAccountId: string | null;
      stripeAccountStatus: string | null;
      stripeChargesEnabled: boolean;
      stripePayoutsEnabled: boolean;
    };
  };
  message: string;
}

export interface DomainVerificationRequest {
  domain: string;
}

export interface DomainVerificationResponse {
  success: boolean;
  data: {
    domain: string;
    verificationToken?: string;
    instructions?: string[];
    verified?: boolean;
  };
  message: string;
}
