export const API_CONFIG = {
  BASE_URL:
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1",
  TIMEOUT: 30000, // Increased to 30 seconds for domain operations
  RETRY_ATTEMPTS: 3,
} as const;

// Platform Configuration
export const PLATFORM_CONFIG = {
  DOMAIN: process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "app.callbrain.io",
  BASE_DOMAIN: process.env.NEXT_PUBLIC_BASE_DOMAIN || "callbrain.io",
  URL: process.env.NEXT_PUBLIC_PLATFORM_URL || "http://localhost:3000",
  CONTACT_URL:
    process.env.NEXT_PUBLIC_CONTACT_URL || "http://localhost:3000/contact",
} as const;

export const ROUTES = {
  ADMIN: "/admin",
  AGENCY: "/agency",
  CLIENT: "/client",
  LOGIN: "/login",
  REGISTER: "/register",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
  VERIFY_EMAIL: "/verify-email",
  VERIFY_EMAIL_PENDING: "/verify-email-pending",
  // Agency routes
  AGENCY_CLIENTS: "/agency/clients",
  AGENCY_SAAS_CONFIG: "/agency/saas-configurator",
  AGENCY_SETTINGS: "/agency/settings",
} as const;
