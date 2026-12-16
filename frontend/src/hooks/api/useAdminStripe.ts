import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getAdminStripeAccountStatus,
  connectAdminStripeAccount,
  disconnectAdminStripeAccount,
} from '@/services/api/admin';
import {
  StripeConnectResponse,
  StripeAccountStatusResponse,
  StripeDisconnectResponse,
} from '@/types/stripe';

// Query keys
const QUERY_KEYS = {
  ADMIN_STRIPE_STATUS: ['admin-stripe-status'] as const,
};

// Get Admin Stripe account status
export function useAdminStripeAccountStatus() {
  return useQuery<StripeAccountStatusResponse>({
    queryKey: QUERY_KEYS.ADMIN_STRIPE_STATUS,
    queryFn: () => getAdminStripeAccountStatus(),
  });
}

// Initiate Admin Stripe Connect
export function useAdminStripeConnect() {
  return useMutation<StripeConnectResponse, Error, void>({
    mutationFn: () => connectAdminStripeAccount(),
  });
}

// Disconnect Admin Stripe account
export function useAdminStripeDisconnect() {
  const queryClient = useQueryClient();

  return useMutation<StripeDisconnectResponse, Error, void>({
    mutationFn: () => disconnectAdminStripeAccount(),
    onSuccess: () => {
      // Invalidate and refetch Admin Stripe status
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ADMIN_STRIPE_STATUS });
      queryClient.invalidateQueries({ queryKey: ['stripe-active-subscriptions'] });
    },
  });
}