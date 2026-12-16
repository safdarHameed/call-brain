import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

// Types
export interface EmailBranding {
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  footerText: string | null;
  companyName: string | null;
  website: string | null;
  supportEmail: string | null;
}

export interface SmtpConfig {
  host: string | null;
  port: number | null;
  secure: boolean;
  username: string | null;
  hasPassword: boolean;
}

export interface EmailSettings {
  provider: "sendgrid" | "mailgun" | "gmail" | "smtp" | null;
  hasApiKey: boolean;
  mailgunDomain: string | null;
  gmailEmail: string | null;
  hasGmailAppPassword: boolean;
  smtp: SmtpConfig | null;
  fromEmail: string | null;
  fromName: string | null;
  replyTo: string | null;
  branding: EmailBranding;
  isConfigured: boolean;
  lastTestedAt: string | null;
  testStatus: "success" | "failed" | null;
}

export interface UpdateEmailSettingsRequest {
  provider?: "sendgrid" | "mailgun" | "gmail" | "smtp" | null;
  apiKey?: string;
  mailgunDomain?: string;
  gmailEmail?: string;
  gmailAppPassword?: string;
  smtp?: {
    host?: string;
    port?: number;
    secure?: boolean;
    username?: string;
    password?: string;
  };
  fromEmail?: string;
  fromName?: string;
  replyTo?: string;
  branding?: Partial<EmailBranding>;
}

export interface VerifyProviderRequest {
  provider: "sendgrid" | "mailgun" | "gmail" | "smtp";
  apiKey?: string;
  mailgunDomain?: string;
  gmailEmail?: string;
  gmailAppPassword?: string;
  smtp?: {
    host: string;
    port: number;
    secure: boolean;
    username: string;
    password: string;
  };
}

export interface SendTestEmailRequest {
  to?: string;
}

export interface EmailPreview {
  html: string;
  text: string | null;
  branding: EmailBranding & { year: number };
}

// Query keys
export const EMAIL_SETTINGS_QUERY_KEYS = {
  settings: ["email-settings"],
  preview: ["email-settings", "preview"],
};

/**
 * Hook to get email settings
 */
export function useEmailSettings() {
  return useQuery<EmailSettings>({
    queryKey: EMAIL_SETTINGS_QUERY_KEYS.settings,
    queryFn: async () => {
      const response = await apiService.get<{
        success: boolean;
        data: EmailSettings;
      }>(ENDPOINTS.EMAIL_SETTINGS.GET);
      return response.data;
    },
    staleTime: 30 * 1000,
  });
}

/**
 * Hook to update email settings
 */
export function useUpdateEmailSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UpdateEmailSettingsRequest) => {
      const response = await apiService.put<{
        success: boolean;
        data: EmailSettings;
      }>(ENDPOINTS.EMAIL_SETTINGS.UPDATE, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: EMAIL_SETTINGS_QUERY_KEYS.settings,
      });
    },
  });
}

/**
 * Hook to verify email provider credentials
 */
export function useVerifyEmailProvider() {
  return useMutation({
    mutationFn: async (data: VerifyProviderRequest) => {
      const response = await apiService.post<{
        success: boolean;
        data: any;
        message: string;
      }>(ENDPOINTS.EMAIL_SETTINGS.VERIFY, data);
      return response;
    },
  });
}

/**
 * Hook to send test email
 */
export function useSendTestEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data?: SendTestEmailRequest) => {
      const response = await apiService.post<{
        success: boolean;
        data: any;
        message: string;
      }>(ENDPOINTS.EMAIL_SETTINGS.TEST, data || {});
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: EMAIL_SETTINGS_QUERY_KEYS.settings,
      });
    },
  });
}

/**
 * Hook to get email preview
 */
export function useEmailPreview(enabled: boolean = true) {
  return useQuery<EmailPreview>({
    queryKey: EMAIL_SETTINGS_QUERY_KEYS.preview,
    queryFn: async () => {
      const response = await apiService.get<{
        success: boolean;
        data: EmailPreview;
      }>(ENDPOINTS.EMAIL_SETTINGS.PREVIEW);
      return response.data;
    },
    enabled,
    staleTime: 10 * 1000,
  });
}

/**
 * Hook to upload email logo
 */
export function useUploadEmailLogo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("logo", file);

      const response = await apiService.post<{
        success: boolean;
        data: { logoUrl: string };
      }>(ENDPOINTS.EMAIL_SETTINGS.UPLOAD_LOGO, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: EMAIL_SETTINGS_QUERY_KEYS.settings,
      });
      queryClient.invalidateQueries({
        queryKey: EMAIL_SETTINGS_QUERY_KEYS.preview,
      });
    },
  });
}

/**
 * Hook to reset email settings
 */
export function useResetEmailSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiService.delete<{
        success: boolean;
        message: string;
      }>(ENDPOINTS.EMAIL_SETTINGS.RESET);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: EMAIL_SETTINGS_QUERY_KEYS.settings,
      });
      queryClient.invalidateQueries({
        queryKey: EMAIL_SETTINGS_QUERY_KEYS.preview,
      });
    },
  });
}
