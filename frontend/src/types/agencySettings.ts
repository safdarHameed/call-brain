// Agency Settings Types
export interface AgencySettings {
  selectedProvider: "vapi" | "retell";
  hasVapiKey: boolean;
  maskedVapiKey?: string;
  hasRetellKey: boolean;
  maskedRetellKey?: string;
  hasRetellWebhookSecret?: boolean;
  maskedRetellWebhookSecret?: string;
  isConfigured: boolean;
  elevenLabsEnabled: boolean;
  // New fields for agency branding
  agencyName?: string;
  agencyLogo?: string;
}

export interface AgencySettingsResponse {
  success: boolean;
  message: string;
  data: AgencySettings;
}

export interface UpdateAgencySettingsRequest {
  selectedProvider: "vapi" | "retell";
  apiKeys: {
    vapiApiKey?: string;
    retellApiKey?: string;
    retellWebhookSecret?: string;
  };
  elevenLabsEnabled?: boolean;
  // New fields for agency branding
  agencyName?: string;
  agencyLogo?: string;
}

export interface UpdateAgencySettingsResponse {
  success: boolean;
  message: string;
  data: AgencySettings;
}

export interface UpdateElevenLabsSettingRequest {
  elevenLabsEnabled: boolean;
}

export interface UpdateElevenLabsSettingResponse {
  success: boolean;
  message: string;
  data: {
    elevenLabsEnabled: boolean;
  };
}
