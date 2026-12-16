import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import {
  getAllAgencyPlans,
  getAgencyPlan,
  createAgencyPlan,
  deleteAgencyPlan,
  updateAgencyPlan,
  UpdateAgencyPlanData,
} from "@/services/api/admin";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  AgencyPlan,
  CreateAgencyPlanRequest,
  AgencyPlanResponse,
  AgencyPlansListResponse,
  DeleteAgencyPlanResponse,
} from "@/types/plans";

// Query keys
const QUERY_KEYS = {
  AGENCY_PLANS: ["agency-plans"] as const,
  AGENCY_PLAN: (id: string) => ["agency-plan", id] as const,
};

// Get all agency plans
export function useAgencyPlans() {
  return useQuery<AgencyPlan[]>({
    queryKey: QUERY_KEYS.AGENCY_PLANS,
    queryFn: async () => {
      try {
        const response = await getAllAgencyPlans();
        // response is expected to be AgencyPlansListResponse (AgencyPlan[])
        // Check if it has data property (axios response) or is the data itself
        const data = (response as any)?.data || response;
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error("Error fetching agency plans:", error);
        return [];
      }
    },
  });
}

// Get single agency plan
export function useAgencyPlan(planId: string) {
  return useQuery<AgencyPlanResponse>({
    queryKey: QUERY_KEYS.AGENCY_PLAN(planId),
    queryFn: async () => {
      try {
        const response = await getAgencyPlan(planId);
        // Cast to unknown first to avoid overlaps
        return ((response as any)?.data || response) as AgencyPlanResponse;
      } catch (error) {
        console.error("Error fetching agency plan:", error);
        throw error;
      }
    },
    enabled: !!planId,
  });
}

// Create agency plan
export function useCreateAgencyPlan() {
  const queryClient = useQueryClient();

  return useMutation<AgencyPlanResponse, Error, CreateAgencyPlanRequest>({
    mutationFn: async (data) => {
      const response = await createAgencyPlan(data);
      return ((response as any)?.data || response) as AgencyPlanResponse;
    },
    onSuccess: () => {
      // Invalidate and refetch agency plans list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AGENCY_PLANS });
      queryClient.invalidateQueries({ queryKey: ["all-agency-plans"] });
    },
  });
}

// Get all agency plans (including archived)
export function useAllAgencyPlans() {
  return useQuery<AgencyPlan[]>({
    queryKey: ["all-agency-plans"],
    queryFn: async () => {
      try {
        const response = await getAllAgencyPlans();
        const data = (response as any)?.data || response;
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error("Error fetching all agency plans:", error);
        return [];
      }
    },
  });
}

// Delete agency plan
export function useDeleteAgencyPlan() {
  const queryClient = useQueryClient();

  return useMutation<DeleteAgencyPlanResponse, Error, string>({
    mutationFn: async (planId) => {
      const response = await deleteAgencyPlan(planId);
      return ((response as any)?.data || response) as DeleteAgencyPlanResponse;
    },
    onSuccess: () => {
      // Invalidate and refetch agency plans list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AGENCY_PLANS });
      queryClient.invalidateQueries({ queryKey: ["all-agency-plans"] });
    },
  });
}

// Reactivate agency plan
export function useReactivateAgencyPlan() {
  const queryClient = useQueryClient();

  return useMutation<AgencyPlanResponse, Error, string>({
    mutationFn: async (planId) => {
      const response = await apiService.patch<AgencyPlanResponse>(
        ENDPOINTS.AGENCY_PLANS.REACTIVATE(planId)
      );
      return ((response as any)?.data || response) as AgencyPlanResponse;
    },
    onSuccess: () => {
      // Invalidate and refetch agency plans list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AGENCY_PLANS });
      queryClient.invalidateQueries({ queryKey: ["all-agency-plans"] });
    },
  });
}

// Update agency plan
export function useUpdateAgencyPlan() {
  const queryClient = useQueryClient();

  return useMutation<AgencyPlanResponse, Error, { planId: string; data: UpdateAgencyPlanData }>({
    mutationFn: async ({ planId, data }) => {
      const response = await updateAgencyPlan(planId, data);
      return ((response as any)?.data || response) as AgencyPlanResponse;
    },
    onSuccess: () => {
      // Invalidate and refetch agency plans list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AGENCY_PLANS });
      queryClient.invalidateQueries({ queryKey: ["all-agency-plans"] });
    },
  });
}

// Reorder agency plans
export function useReorderAgencyPlans() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: string; order: number }[]>({
    mutationFn: async (plans) => {
      await apiService.post(ENDPOINTS.AGENCY_PLANS.REORDER, { plans });
    },
    onSuccess: () => {
      // Invalidate and refetch agency plans list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AGENCY_PLANS });
      queryClient.invalidateQueries({ queryKey: ["all-agency-plans"] });
    },
  });
}
