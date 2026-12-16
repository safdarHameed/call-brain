// Stripe Connect Types
export interface StripeConnectResponse {
  success: boolean;
  message: string;
  data: {
    message: string;
    data: {
      authorizationUrl: string;
      state: string;
      redirectUri: string;
    };
  };
}

export interface StripeAccountCapabilities {
  [key: string]: 'active' | 'inactive' | 'pending';
}

export interface StripeAccountRequirements {
  alternatives: string[];
  current_deadline: string | null;
  currently_due: string[];
  disabled_reason: string | null;
  errors: string[];
  eventually_due: string[];
  past_due: string[];
  pending_verification: string[];
}

export interface StripeAccountStatus {
  connected: boolean;
  status: 'pending' | 'restricted' | 'enabled' | 'rejected';
  onboardingCompleted: boolean;
  accountId: string | null;
  capabilities: StripeAccountCapabilities;
  requirements: StripeAccountRequirements;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  publishableKey: string | null;
  country: string | null;
  defaultCurrency: string | null;
}

export interface StripeAccountStatusResponse {
  success: boolean;
  message: string;
  data: {
    message: string;
    data: StripeAccountStatus;
  };
}

export interface StripeDisconnectResponse {
  success: boolean;
  message: string;
}

export interface StripeDisconnectCheck {
  stripeAccountId: string | null;
  canDisconnect: boolean;
  blockingSubscriptionCount: number;
  blockingByStatus: Record<string, number>;
  blockingByPlanType: Record<string, number>;
  totalSubscriptionCount: number;
  subscriptionCountsByStatus: Record<string, number>;
  subscriptionCountsByPlanType: Record<string, number>;
  message: string | null;
}

export interface StripeDisconnectCheckResponse {
  success: boolean;
  message: string;
  data: {
    message: string;
    data: StripeDisconnectCheck;
  };
}