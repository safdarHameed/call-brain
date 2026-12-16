export const PROVIDER_LABELS = {
  vapi: "Primary AI Platform",
  retell: "Advanced Voice AI",
} as const;

export const PROVIDER_DISPLAY_NAMES = {
  vapi: "AI Platform",
  retell: "Voice AI",
} as const;

export const PROVIDER_SETTINGS_LABELS = {
  vapi: "AI Configuration",
  retell: "Voice Configuration",
} as const;

export type ProviderType = keyof typeof PROVIDER_LABELS;
