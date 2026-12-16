export interface Subscription {
  id: string;
  status: "active" | "trialing" | "past_due" | "canceled" | "incomplete";
  planType: "agency_plan" | "client_plan";
  current_period_end: string;
  trial_end?: string;
  cancel_at_period_end?: boolean;
  canceled_at?: string;
  cancellation_effective_date?: string;
  plan: {
    id: string;
    name: string;
    limits: {
      max_clients: number;
    };
    prices: Array<{
      interval: string;
      amount: number;
      stripe_price_id: string;
      stripe_product_id: string;
    }>;
  };
  customer?: {
    id: string;
    email: string;
  };
}

export interface SubscriptionStatus {
  isSubscribed: boolean;
  subscription: Subscription | null;
}

// Type for successResponse format
interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

export interface CreateCheckoutSessionRequest {
  plan_id: string;
  plan_type: "agency_plan" | "client_plan";
  billing_interval?: "month" | "year";
  success_url: string;
  cancel_url: string;
}

export interface CreateCheckoutSessionResponse {
  url: string;
}

// Updated to handle both old and new response formats
export type CreateCheckoutSessionResponseType =
  | SuccessResponse<CreateCheckoutSessionResponse>
  | CreateCheckoutSessionResponse;

export interface CustomerPortalRequest {
  return_url: string;
}

export interface CustomerPortalResponse {
  url: string;
}

// Updated to handle both old and new response formats
export type CustomerPortalResponseType =
  | SuccessResponse<CustomerPortalResponse>
  | CustomerPortalResponse;

// Updated to handle both old and new response formats
export type SubscriptionStatusResponse =
  | SuccessResponse<SubscriptionStatus>
  | SubscriptionStatus;

// Change plan request types
export interface ChangePlanRequest {
  plan_id: string;
  interval?: string;
}

// Change plan response types
export interface ChangePlanResponse {
  subscription: {
    id: string;
    status: string;
    current_period_end: number;
    new_plan: {
      id: string;
      name: string;
      max_clients: number;
    };
  };
}

// Updated to handle both old and new response formats
export type ChangePlanResponseType =
  | SuccessResponse<ChangePlanResponse>
  | ChangePlanResponse;
