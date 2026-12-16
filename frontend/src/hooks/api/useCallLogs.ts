import { useQuery } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { Call } from "@/types/callList";

export interface CallLogsListParams {
  assistantId?: string;
  provider?: "vapi" | "retell";
  limit?: number;
  offset?: number;
  startDate?: string;
  endDate?: string;
}

export interface CallLogsPagination {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface CallLogsListResponse {
  success: boolean;
  data: {
    callLogs: Call[];
    pagination: CallLogsPagination;
  };
  message: string;
}

/**
 * Get call logs with pagination support
 * @param params - Query parameters for filtering and pagination
 */
export const useCallLogs = (params?: CallLogsListParams) => {
  return useQuery({
    queryKey: ["call-logs", params],
    queryFn: async (): Promise<CallLogsListResponse> => {
      const queryParams = new URLSearchParams();
      
      if (params?.assistantId) {
        queryParams.append("assistantId", params.assistantId);
      }
      if (params?.provider) {
        queryParams.append("provider", params.provider);
      }
      if (params?.limit) {
        queryParams.append("limit", params.limit.toString());
      }
      if (params?.offset) {
        queryParams.append("offset", params.offset.toString());
      }
      if (params?.startDate) {
        queryParams.append("startDate", params.startDate);
      }
      if (params?.endDate) {
        queryParams.append("endDate", params.endDate);
      }

      const queryString = queryParams.toString();
      const url = queryString
        ? `${ENDPOINTS.CALL_LOGS.LIST}?${queryString}`
        : ENDPOINTS.CALL_LOGS.LIST;

      return await apiService.get<CallLogsListResponse>(url);
    },
    staleTime: 30 * 1000, // 30 seconds
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
};

