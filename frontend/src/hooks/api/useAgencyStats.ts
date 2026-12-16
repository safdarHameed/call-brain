import { useQuery } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { useAuth } from "@/contexts/AuthContext";

export interface AgencyStats {
  clientCount: number;
  maxClients: number;
  planName: string;
  subscriptionStatus: string;
  trialEnd?: string;
  isSubscribed: boolean;
}

export interface AgencyStatsResponse {
  success: boolean;
  data: AgencyStats;
  message: string;
}

// Get agency usage statistics
export function useAgencyStats() {
  const { state } = useAuth();
  const isAgency = state.user?.role === "agency";

  return useQuery<AgencyStatsResponse>({
    queryKey: ["agency-stats"],
    queryFn: () => apiService.get<AgencyStatsResponse>("/agency/stats"),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
    enabled: isAgency, // Only fetch for agency users
  });
}
