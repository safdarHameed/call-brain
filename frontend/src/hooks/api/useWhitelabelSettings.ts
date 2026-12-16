import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  WhitelabelSettings,
  WhitelabelSettingsResponse,
  UpdateWhitelabelSettingsRequest,
  UpdateWhitelabelSettingsResponse,
  DomainVerificationRequest,
  DomainVerificationResponse,
} from "@/types/whitelabel";

// Query keys
const QUERY_KEYS = {
  WHITELABEL_SETTINGS: ["whitelabel-settings"] as const,
};

// Get whitelabel settings
export const useWhitelabelSettings = (options?: { enabled?: boolean }) => {
  return useQuery<WhitelabelSettingsResponse>({
    queryKey: QUERY_KEYS.WHITELABEL_SETTINGS,
    queryFn: (): Promise<WhitelabelSettingsResponse> =>
      apiService.get(ENDPOINTS.AGENCY.BRANDING),
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: options?.enabled !== false, // Default to true unless explicitly disabled
  });
};

// Update whitelabel settings
export const useUpdateWhitelabelSettings = () => {
  const queryClient = useQueryClient();

  return useMutation<
    UpdateWhitelabelSettingsResponse,
    Error,
    UpdateWhitelabelSettingsRequest
  >({
    mutationFn: (
      data: UpdateWhitelabelSettingsRequest
    ): Promise<UpdateWhitelabelSettingsResponse> =>
      apiService.put(ENDPOINTS.AGENCY.BRANDING, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.WHITELABEL_SETTINGS,
      });
    },
    onError: (error) => {
      console.error("Update whitelabel settings failed:", error);
    },
  });
};

// Verify domain ownership
export const useVerifyDomain = () => {
  return useMutation<
    DomainVerificationResponse,
    Error,
    DomainVerificationRequest
  >({
    mutationFn: (
      data: DomainVerificationRequest
    ): Promise<DomainVerificationResponse> =>
      apiService.post(ENDPOINTS.AGENCY.VERIFY_DOMAIN, data),
    onError: (error) => {
      console.error("Domain verification failed:", error);
    },
  });
};

// Complete domain verification
export const useCompleteDomainVerification = () => {
  const queryClient = useQueryClient();

  return useMutation<
    DomainVerificationResponse,
    Error,
    DomainVerificationRequest
  >({
    mutationFn: (
      data: DomainVerificationRequest
    ): Promise<DomainVerificationResponse> =>
      apiService.post(ENDPOINTS.AGENCY.COMPLETE_DOMAIN_VERIFICATION, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.WHITELABEL_SETTINGS,
      });
    },
    onError: (error) => {
      console.error("Complete domain verification failed:", error);
    },
  });
};
