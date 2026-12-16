import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  StripeConnectResponse,
  StripeAccountStatusResponse,
  StripeDisconnectResponse,
  StripeDisconnectCheckResponse,
} from "@/types/stripe";

// Query keys
const QUERY_KEYS = {
  STRIPE_STATUS: ["stripe-status"] as const,
  STRIPE_ACTIVE_SUBSCRIPTIONS: ["stripe-active-subscriptions"] as const,
};

// Get Stripe account status
export function useStripeAccountStatus() {
  return useQuery<StripeAccountStatusResponse>({
    queryKey: QUERY_KEYS.STRIPE_STATUS,
    queryFn: () =>
      apiService.get<StripeAccountStatusResponse>(
        ENDPOINTS.STRIPE.ACCOUNT_STATUS
      ),
  });
}

// Initiate Stripe Connect
export function useStripeConnect() {
  return useMutation<StripeConnectResponse, Error, void>({
    mutationFn: () =>
      apiService.post<StripeConnectResponse>(ENDPOINTS.STRIPE.CONNECT, {}),
  });
}

// Disconnect Stripe account
export function useStripeDisconnect() {
  const queryClient = useQueryClient();

  return useMutation<StripeDisconnectResponse, Error, void>({
    mutationFn: () =>
      apiService.post<StripeDisconnectResponse>(
        ENDPOINTS.STRIPE.DISCONNECT,
        {}
      ),
    onSuccess: () => {
      // Invalidate and refetch Stripe status
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.STRIPE_STATUS });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.STRIPE_ACTIVE_SUBSCRIPTIONS,
      });
    },
  });
}

// Check active subscriptions for disconnect validation
export function useCheckActiveSubscriptions(enabled: boolean = true) {
  return useQuery<StripeDisconnectCheckResponse>({
    queryKey: QUERY_KEYS.STRIPE_ACTIVE_SUBSCRIPTIONS,
    queryFn: () =>
      apiService.get<StripeDisconnectCheckResponse>(
        ENDPOINTS.STRIPE.CHECK_ACTIVE_SUBSCRIPTIONS
      ),
    enabled: enabled, // Enable when Stripe is connected
  });
}
