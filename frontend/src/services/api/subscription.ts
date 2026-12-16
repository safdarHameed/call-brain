import { apiService } from "./base";
import { ENDPOINTS } from "./endpoints";
import type {
  SubscriptionStatusResponse,
  CreateCheckoutSessionRequest,
  CreateCheckoutSessionResponse,
  CreateCheckoutSessionResponseType,
  CustomerPortalRequest,
  CustomerPortalResponse,
  CustomerPortalResponseType,
} from "@/types/subscription";

// Type for successResponse format
interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

// ==================== Subscription Management ====================

export const getSubscriptionStatus = () => {
  return apiService.get<
    SuccessResponse<SubscriptionStatusResponse> | SubscriptionStatusResponse
  >(ENDPOINTS.SUBSCRIPTION.ME);
};

export const createCheckoutSession = (data: CreateCheckoutSessionRequest) => {
  return apiService.post<CreateCheckoutSessionResponseType>(
    ENDPOINTS.SUBSCRIPTION.CREATE_CHECKOUT_SESSION,
    data
  );
};

export const createCustomerPortalSession = (data: CustomerPortalRequest) => {
  return apiService.post<CustomerPortalResponseType>(
    ENDPOINTS.SUBSCRIPTION.CUSTOMER_PORTAL,
    data
  );
};
