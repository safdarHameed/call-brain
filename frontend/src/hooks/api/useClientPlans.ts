import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { ClientPlan, CreateClientPlanRequest } from "@/types/plans";

// Type for successResponse format
interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

// Get all client plans for the authenticated agency (active only)
export function useClientPlans() {
  return useQuery({
    queryKey: ["client-plans"],
    queryFn: async (): Promise<ClientPlan[]> => {
      try {
        const response = await apiService.get<
          SuccessResponse<ClientPlan[]> | ClientPlan[]
        >(ENDPOINTS.CLIENT_PLANS.LIST);
        // Handle successResponse format: { success: true, data: [...], message: "..." }
        const plans =
          (response as SuccessResponse<ClientPlan[]>).data || response;
        return Array.isArray(plans) ? plans : [];
      } catch (error) {
        console.error("Error fetching client plans:", error);
        // Return empty array instead of throwing to prevent undefined
        return [];
      }
    },
  });
}

// Get all client plans for the authenticated agency (including archived)
export function useAllClientPlans() {
  return useQuery({
    queryKey: ["all-client-plans"],
    queryFn: async (): Promise<ClientPlan[]> => {
      try {
        const response = await apiService.get<
          SuccessResponse<ClientPlan[]> | ClientPlan[]
        >(ENDPOINTS.CLIENT_PLANS.LIST_ALL);
        // Handle successResponse format: { success: true, data: [...], message: "..." }
        const plans =
          (response as SuccessResponse<ClientPlan[]>).data || response;
        return Array.isArray(plans) ? plans : [];
      } catch (error) {
        console.error("Error fetching all client plans:", error);
        // Return empty array instead of throwing to prevent undefined
        return [];
      }
    },
  });
}

// Get a single client plan by ID
export function useClientPlan(planId: string) {
  return useQuery({
    queryKey: ["client-plan", planId],
    queryFn: async (): Promise<ClientPlan | null> => {
      try {
        const response = await apiService.get<
          SuccessResponse<ClientPlan> | ClientPlan
        >(ENDPOINTS.CLIENT_PLANS.GET(planId));
        // Handle successResponse format: { success: true, data: {...}, message: "..." }
        return (
          (response as SuccessResponse<ClientPlan>).data || response || null
        );
      } catch (error) {
        console.error("Error fetching client plan:", error);
        return null;
      }
    },
    enabled: !!planId,
  });
}

// Create a new client plan
export function useCreateClientPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateClientPlanRequest): Promise<ClientPlan> => {
      const response = await apiService.post<
        SuccessResponse<ClientPlan> | ClientPlan
      >(ENDPOINTS.CLIENT_PLANS.CREATE, data);
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      return (response as SuccessResponse<ClientPlan>).data || response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-plans"] });
    },
  });
}

// Update a client plan
export function useUpdateClientPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      planId,
      data,
    }: {
      planId: string;
      data: Partial<CreateClientPlanRequest>;
    }): Promise<ClientPlan> => {
      const response = await apiService.patch<
        SuccessResponse<ClientPlan> | ClientPlan
      >(ENDPOINTS.CLIENT_PLANS.UPDATE(planId), data);
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      return (response as SuccessResponse<ClientPlan>).data || response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-plans"] });
      queryClient.invalidateQueries({ queryKey: ["all-client-plans"] });
    },
  });
}

// Delete a client plan
export function useDeleteClientPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (planId: string): Promise<void> => {
      await apiService.delete(ENDPOINTS.CLIENT_PLANS.DELETE(planId));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-plans"] });
      queryClient.invalidateQueries({ queryKey: ["all-client-plans"] });
    },
  });
}

// Reactivate a client plan
export function useReactivateClientPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (planId: string): Promise<ClientPlan> => {
      const response = await apiService.patch<
        SuccessResponse<ClientPlan> | ClientPlan
      >(ENDPOINTS.CLIENT_PLANS.REACTIVATE(planId));
      return (response as SuccessResponse<ClientPlan>).data || response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-plans"] });
      queryClient.invalidateQueries({ queryKey: ["all-client-plans"] });
    },
  });
}

// Reorder client plans
export function useReorderClientPlans() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (plans: { id: string; order: number }[]): Promise<void> => {
      await apiService.post(ENDPOINTS.CLIENT_PLANS.REORDER, { plans });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-plans"] });
      queryClient.invalidateQueries({ queryKey: ["all-client-plans"] });
    },
  });
}
