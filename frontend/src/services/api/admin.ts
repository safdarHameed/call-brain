import { apiService } from "./base";
import type {
  GetAllAgenciesResponse,
  GetAgencyClientsResponse,
  GetAllUsersResponse,
  GetUserDetailsResponse,
  CreateUserResponse,
  UpdateUserResponse,
  UpdateUserStatusResponse,
  ResetUserPasswordResponse,
  DeleteUserResponse,
  GetUserStatsResponse,
  BulkUsersResponse,
} from "@/types/admin";
import type {
  StripeConnectResponse,
  StripeAccountStatusResponse,
  StripeDisconnectResponse,
} from "@/types/stripe";
import type {
  AgencyPlan,
  ClientPlan,
  CreateAgencyPlanRequest,
  AgencyPlanResponse,
  AgencyPlansListResponse,
  DeleteAgencyPlanResponse,
} from "@/types/plans";
import type {
  ChangePlanRequest,
  ChangePlanResponseType,
} from "@/types/subscription";
import { ENDPOINTS } from "./endpoints";

// ==================== Agency Management ====================

export const getAllAgencies = () => {
  return apiService.get<GetAllAgenciesResponse>("/admin/agencies");
};

export const getAgencyClients = (agencyId: string) => {
  return apiService.get<GetAgencyClientsResponse>(
    `/admin/agencies/${agencyId}/clients`
  );
};

export interface ToggleAgencyStatusResponse {
  agency: {
    id: string;
    email: string;
    isActive: boolean;
  };
  clientsAffected: number;
}

export const toggleAgencyStatus = (agencyId: string) => {
  return apiService.patch<ToggleAgencyStatusResponse>(
    `/admin/agencies/${agencyId}/status`
  );
};

// ==================== User Management ====================

export const getAllUsers = (role?: string) => {
  const query = role ? `?role=${role}` : "";
  return apiService.get<GetAllUsersResponse>(`/admin/users${query}`);
};

export const getUserDetails = (userId: string) => {
  return apiService.get<GetUserDetailsResponse>(`/admin/users/${userId}`);
};

export const createUser = (data: {
  email: string;
  password: string;
  username?: string;
  role: "admin" | "agency";
}) => {
  return apiService.post<CreateUserResponse>("/admin/users", data);
};

export const updateUser = (
  userId: string,
  data: { email?: string; username?: string; emailVerified?: boolean }
) => {
  return apiService.put<UpdateUserResponse>(`/admin/users/${userId}`, data);
};

export const updateUserStatus = (userId: string, isActive: boolean) => {
  return apiService.put<UpdateUserStatusResponse>(
    `/admin/users/${userId}/status`,
    { isActive }
  );
};

export const resetUserPassword = (userId: string, newPassword: string) => {
  return apiService.post<ResetUserPasswordResponse>(
    `/admin/users/${userId}/reset-password`,
    { newPassword }
  );
};

export const deleteUser = (userId: string) => {
  return apiService.delete<DeleteUserResponse>(`/admin/users/${userId}`);
};

// ==================== User Statistics ====================

export const getUserStats = () => {
  return apiService.get<GetUserStatsResponse>("/admin/users/stats");
};

export const getDashboardStats = () => {
  return apiService.get("/admin/dashboard/stats");
};

export const getPlanDistribution = () => {
  return apiService.get("/admin/plans/distribution");
};

// ==================== Bulk Operations ====================

export const bulkActivateUsers = (userIds: string[]) => {
  return apiService.post<BulkUsersResponse>("/admin/users/bulk-activate", {
    userIds,
  });
};

export const bulkDeactivateUsers = (userIds: string[]) => {
  return apiService.post<BulkUsersResponse>("/admin/users/bulk-deactivate", {
    userIds,
  });
};

// ==================== Admin Stripe Management ====================
// Admin uses the same Stripe endpoints as agencies since admin is also a connected account

export const getAdminStripeAccountStatus = () => {
  return apiService.get<StripeAccountStatusResponse>("/stripe/account-status");
};

export const connectAdminStripeAccount = () => {
  return apiService.post<StripeConnectResponse>("/stripe/connect", {});
};

export const disconnectAdminStripeAccount = () => {
  return apiService.post<StripeDisconnectResponse>("/stripe/disconnect", {});
};

// ==================== Agency Plans Management ====================

export const getAllAgencyPlans = () => {
  return apiService.get<AgencyPlansListResponse>(ENDPOINTS.AGENCY_PLANS.LIST);
};

export const getAgencyPlan = (planId: string) => {
  return apiService.get<AgencyPlanResponse>(ENDPOINTS.AGENCY_PLANS.GET(planId));
};

export const createAgencyPlan = (data: CreateAgencyPlanRequest) => {
  return apiService.post<AgencyPlanResponse>(
    ENDPOINTS.AGENCY_PLANS.CREATE,
    data
  );
};

export const deleteAgencyPlan = (planId: string) => {
  return apiService.delete<DeleteAgencyPlanResponse>(
    ENDPOINTS.AGENCY_PLANS.DELETE(planId)
  );
};

export const updateAgencyPlan = (planId: string, data: UpdateAgencyPlanData) => {
  return apiService.patch<AgencyPlanResponse>(
    ENDPOINTS.AGENCY_PLANS.UPDATE(planId),
    data
  );
};

export interface UpdateAgencyPlanData {
  name?: string;
  description?: string;
  limits?: {
    max_clients: number;
  };
  trial_days?: number;
  visibility?: "all" | "specific";
  allowed_agencies?: string[];
}

// ==================== Public Plans (for subscription) ====================

export const getPublicAgencyPlans = () => {
  return apiService.get<SuccessResponse<AgencyPlan[]> | AgencyPlan[]>(
    ENDPOINTS.AGENCY_PLANS.PUBLIC
  );
};

// Type for successResponse format
interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

export const getClientPlansByAgency = (agencyId: string) => {
  return apiService.get<SuccessResponse<ClientPlan[]> | ClientPlan[]>(
    ENDPOINTS.CLIENT_PLANS.BY_AGENCY(agencyId)
  );
};

// Change agency plan
export const changeAgencyPlan = async (data: ChangePlanRequest) => {
  return apiService.post<ChangePlanResponseType>(
    ENDPOINTS.SUBSCRIPTION.CHANGE_PLAN,
    data
  );
};

// Change client plan
export const changeClientPlan = async (data: ChangePlanRequest) => {
  return apiService.post<ChangePlanResponseType>(
    ENDPOINTS.SUBSCRIPTION.CHANGE_CLIENT_PLAN,
    data
  );
};
