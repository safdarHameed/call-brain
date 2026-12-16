import { useQuery } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { CallListResponse } from "@/types/callList";

// Get call list for a specific agent
export const useCallList = (agentId: string) => {
  return useQuery({
    queryKey: ["call-list", agentId],
    queryFn: (): Promise<CallListResponse> =>
      apiService.get(ENDPOINTS.CALL_LIST.GET(agentId)),
    enabled: !!agentId,
    staleTime: 30 * 1000, // 30 seconds
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
};
