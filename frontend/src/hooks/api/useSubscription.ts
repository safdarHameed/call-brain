import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSubscriptionStatus,
  createCheckoutSession,
  createCustomerPortalSession,
} from "@/services/api/subscription";
import {
  SubscriptionStatusResponse,
  SubscriptionStatus,
  CreateCheckoutSessionRequest,
  CreateCheckoutSessionResponse,
  CreateCheckoutSessionResponseType,
  CustomerPortalRequest,
  CustomerPortalResponse,
  ChangePlanRequest,
  ChangePlanResponse,
  ChangePlanResponseType,
} from "@/types/subscription";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { changeAgencyPlan, changeClientPlan } from "@/services/api/admin";

// Type for successResponse format
interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

// Query keys
const QUERY_KEYS = {
  SUBSCRIPTION_STATUS: ["subscription-status"] as const,
};

// Get subscription status
export function useSubscriptionStatus() {
  return useQuery<SubscriptionStatus>({
    queryKey: QUERY_KEYS.SUBSCRIPTION_STATUS,
    queryFn: async () => {
      const response = await getSubscriptionStatus();
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      return (response as SuccessResponse<SubscriptionStatus>).data || response;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  });
}

// Create checkout session
export function useCreateCheckoutSession() {
  return useMutation<
    CreateCheckoutSessionResponse,
    Error,
    CreateCheckoutSessionRequest
  >({
    mutationFn: async (data) => {
      const response = await createCheckoutSession(data);
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      return (
        (response as SuccessResponse<CreateCheckoutSessionResponse>).data ||
        response
      );
    },
  });
}

// Create customer portal session
export function useCustomerPortal() {
  return useMutation<CustomerPortalResponse, Error, CustomerPortalRequest>({
    mutationFn: async (data) => {
      const response = await createCustomerPortalSession(data);
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      return (
        (response as SuccessResponse<CustomerPortalResponse>).data || response
      );
    },
  });
}

// Invalidate subscription status (useful after successful checkout)
export function useInvalidateSubscription() {
  const queryClient = useQueryClient();

  return () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SUBSCRIPTION_STATUS });
  };
}

// Change agency plan
export function useChangeAgencyPlan() {
  const queryClient = useQueryClient();

  return useMutation<ChangePlanResponse, Error, ChangePlanRequest>({
    mutationFn: async (data) => {
      const response = await changeAgencyPlan(data);
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      return (response as SuccessResponse<ChangePlanResponse>).data || response;
    },
    onSuccess: () => {
      // Invalidate and refetch relevant queries
      queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
      queryClient.invalidateQueries({ queryKey: ["agency-stats"] });
    },
  });
}

// Change client plan
export function useChangeClientPlan() {
  const queryClient = useQueryClient();

  return useMutation<ChangePlanResponse, Error, ChangePlanRequest>({
    mutationFn: async (data) => {
      const response = await changeClientPlan(data);
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      return (response as SuccessResponse<ChangePlanResponse>).data || response;
    },
    onSuccess: () => {
      // Invalidate and refetch relevant queries
      queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
      queryClient.invalidateQueries({ queryKey: ["client-usage"] });
    },
  });
}
