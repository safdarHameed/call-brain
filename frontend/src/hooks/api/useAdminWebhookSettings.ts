import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

// Types
export interface WebhookSettings {
  enabled: boolean;
  url: string | null;
  hasSecret: boolean;
  lastTriggeredAt: string | null;
  lastTriggeredStatus: "success" | "failed" | null;
  lastTriggeredError: string | null;
}

export interface UpdateWebhookSettingsRequest {
  enabled?: boolean;
  url?: string;
  secret?: string;
}

// Query keys
export const ADMIN_WEBHOOK_SETTINGS_QUERY_KEYS = {
  settings: ["admin-webhook-settings"],
};

/**
 * Hook to get admin webhook settings
 */
export function useAdminWebhookSettings() {
  return useQuery<WebhookSettings>({
    queryKey: ADMIN_WEBHOOK_SETTINGS_QUERY_KEYS.settings,
    queryFn: async () => {
      const response = await apiService.get<{
        success: boolean;
        data: WebhookSettings;
      }>(ENDPOINTS.ADMIN.WEBHOOK_SETTINGS.GET);
      return response.data;
    },
    staleTime: 30 * 1000,
  });
}

/**
 * Hook to update admin webhook settings
 */
export function useUpdateAdminWebhookSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UpdateWebhookSettingsRequest) => {
      const response = await apiService.put<{
        success: boolean;
        data: WebhookSettings;
      }>(ENDPOINTS.ADMIN.WEBHOOK_SETTINGS.UPDATE, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ADMIN_WEBHOOK_SETTINGS_QUERY_KEYS.settings,
      });
    },
  });
}

/**
 * Hook to test webhook
 */
export function useTestAdminWebhook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ eventType }: { eventType: string }) => {
      const response = await apiService.post<{
        success: boolean;
        data: any;
        message: string;
      }>(ENDPOINTS.ADMIN.WEBHOOK_SETTINGS.TEST, { eventType });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ADMIN_WEBHOOK_SETTINGS_QUERY_KEYS.settings,
      });
    },
  });
}

