/**
 * Analytics API Hooks
 * React Query hooks for analytics data operations
 */

import { useQuery } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  AnalyticsResponse,
  AssistantAnalyticsResponse,
  AnalyticsParams,
  SuccessResponse,
} from "@/types/analytics";

// Query keys
export const ANALYTICS_QUERY_KEYS = {
  all: ["analytics"] as const,
  client: (params: AnalyticsParams) =>
    [...ANALYTICS_QUERY_KEYS.all, "client", params] as const,
  assistant: (assistantId: string, params: AnalyticsParams) =>
    [...ANALYTICS_QUERY_KEYS.all, "assistant", assistantId, params] as const,
};

/**
 * Hook to fetch client analytics data
 * @param params Analytics parameters (start, end, step, timezone)
 * @param options Query options
 */
export function useClientAnalytics(
  params: AnalyticsParams,
  options?: { enabled?: boolean }
) {
  return useQuery<SuccessResponse<AnalyticsResponse>>({
    queryKey: ANALYTICS_QUERY_KEYS.client(params),
    queryFn: () => {
      const searchParams = new URLSearchParams({
        start: params.start,
        end: params.end,
        ...(params.step && { step: params.step }),
        ...(params.timezone && { timezone: params.timezone }),
      });

      return apiService.get<SuccessResponse<AnalyticsResponse>>(
        `${ENDPOINTS.ANALYTICS.CLIENT}?${searchParams.toString()}`
      );
    },
    enabled: options?.enabled !== false && !!params.start && !!params.end,
    staleTime: 0, // Always fetch fresh data for analytics
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

/**
 * Hook to fetch analytics for a specific assistant
 * @param assistantId Assistant ID
 * @param params Analytics parameters (start, end, step, timezone)
 * @param options Query options
 */
export function useAssistantAnalytics(
  assistantId: string,
  params: AnalyticsParams,
  options?: { enabled?: boolean }
) {
  return useQuery<SuccessResponse<AssistantAnalyticsResponse>>({
    queryKey: ANALYTICS_QUERY_KEYS.assistant(assistantId, params),
    queryFn: () => {
      const searchParams = new URLSearchParams({
        start: params.start,
        end: params.end,
        ...(params.step && { step: params.step }),
        ...(params.timezone && { timezone: params.timezone }),
      });

      return apiService.get<SuccessResponse<AssistantAnalyticsResponse>>(
        `${ENDPOINTS.ANALYTICS.CLIENT_ASSISTANT(
          assistantId
        )}?${searchParams.toString()}`
      );
    },
    enabled:
      options?.enabled !== false &&
      !!assistantId &&
      !!params.start &&
      !!params.end,
    staleTime: 0, // Always fetch fresh data for analytics
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

/**
 * Hook to get analytics for the last 30 days (convenience hook)
 */
export function useClientAnalyticsLast30Days(options?: { enabled?: boolean }) {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 30);

  const params: AnalyticsParams = {
    start: start.toISOString(),
    end: end.toISOString(),
    step: "day",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };

  return useClientAnalytics(params, options);
}

/**
 * Hook to get analytics for a custom date range
 * @param startDate Start date
 * @param endDate End date
 * @param step Time step (default: "day")
 * @param timezone Timezone (default: user's timezone)
 */
export function useClientAnalyticsDateRange(
  startDate: Date,
  endDate: Date,
  step: string = "day",
  timezone?: string,
  options?: { enabled?: boolean }
) {
  const params: AnalyticsParams = {
    start: startDate.toISOString(),
    end: endDate.toISOString(),
    step,
    timezone:
      timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };

  return useClientAnalytics(params, options);
}
