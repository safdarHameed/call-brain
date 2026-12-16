import { useQuery } from "@tanstack/react-query";
import {
  getPublicAgencyPlans,
  getClientPlansByAgency,
} from "@/services/api/admin";
import { AgencyPlan, ClientPlan } from "@/types/plans";
import { useClientAgencyInfo } from "./useClientAgencyInfo";

// Type for successResponse format
interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

// Query keys
const QUERY_KEYS = {
  PUBLIC_AGENCY_PLANS: ["public-agency-plans"] as const,
  CLIENT_PLANS_BY_AGENCY: (agencyId: string) =>
    ["client-plans", agencyId] as const,
};

// Get public agency plans (for subscription)
export function usePublicAgencyPlans() {
  return useQuery<AgencyPlan[]>({
    queryKey: QUERY_KEYS.PUBLIC_AGENCY_PLANS,
    queryFn: async () => {
      try {
        const response = await getPublicAgencyPlans();
        // Handle successResponse format: { success: true, data: [...], message: "..." }
        const plans =
          (response as SuccessResponse<AgencyPlan[]>).data ||
          (response as AgencyPlan[]);
        // Ensure we always return an array
        return Array.isArray(plans) ? plans : [];
      } catch (error) {
        console.error("Error fetching public agency plans:", error);
        return [];
      }
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

// Get client plans by agency
export function useClientPlansByAgency(
  agencyId: string,
  options?: { enabled?: boolean }
) {
  return useQuery<ClientPlan[]>({
    queryKey: QUERY_KEYS.CLIENT_PLANS_BY_AGENCY(agencyId),
    queryFn: async () => {
      try {
        const response = await getClientPlansByAgency(agencyId);
        // Handle successResponse format: { success: true, data: [...], message: "..." }
        const plans =
          (response as SuccessResponse<ClientPlan[]>).data || response;
        // Ensure we always return an array
        return Array.isArray(plans) ? plans : [];
      } catch (error) {
        console.error("Error fetching client plans by agency:", error);
        return [];
      }
    },
    enabled: (options?.enabled ?? true) && !!agencyId, // Use provided enabled option and agencyId check
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}
