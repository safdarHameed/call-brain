import { useQuery } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

export interface ClientAgencyInfo {
  agency: {
    id: string;
    email: string;
    selectedProvider: string;
    isConfigured: boolean;
    canUseAI: boolean;
    elevenLabsEnabled: boolean;
  };
}

export interface ClientAgencyInfoResponse {
  success: boolean;
  data: ClientAgencyInfo;
  message: string;
}

// Get client's agency information
export function useClientAgencyInfo(options?: { enabled?: boolean }) {
  return useQuery<ClientAgencyInfoResponse>({
    queryKey: ["client-agency-info"],
    queryFn: async () => {
      const response = await apiService.get<ClientAgencyInfoResponse>(
        ENDPOINTS.CLIENT.AGENCY_INFO
      );
      return response;
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
    enabled: options?.enabled ?? true, // Default to true, but allow disabling
  });
}
