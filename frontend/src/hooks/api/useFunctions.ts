import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  FunctionTool,
  FunctionToolListResponse,
  FunctionToolResponse,
  DeleteFunctionToolResponse,
  CreateFunctionRequest,
  UpdateFunctionRequest,
} from "@/types/functions";

// Query keys
const QUERY_KEYS = {
  FUNCTIONS: ["functions"] as const,
  FUNCTION: (id: string) => ["functions", id] as const,
};

// Get all function tools
export function useFunctions() {
  return useQuery<FunctionToolListResponse>({
    queryKey: QUERY_KEYS.FUNCTIONS,
    queryFn: () =>
      apiService.get<FunctionToolListResponse>(ENDPOINTS.FUNCTIONS.LIST),
  });
}

// Get single function tool
export function useFunction(toolId: string) {
  return useQuery<FunctionToolResponse>({
    queryKey: QUERY_KEYS.FUNCTION(toolId),
    queryFn: () =>
      apiService.get<FunctionToolResponse>(ENDPOINTS.FUNCTIONS.GET(toolId)),
    enabled: !!toolId,
  });
}

// Create function tool
export function useCreateFunction() {
  const queryClient = useQueryClient();

  return useMutation<FunctionToolResponse, Error, CreateFunctionRequest>({
    mutationFn: (data: CreateFunctionRequest) =>
      apiService.post<FunctionToolResponse>(ENDPOINTS.FUNCTIONS.CREATE, data),
    onSuccess: () => {
      // Invalidate and refetch functions list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.FUNCTIONS });
    },
  });
}

// Update function tool
export function useUpdateFunction() {
  const queryClient = useQueryClient();

  return useMutation<
    FunctionToolResponse,
    Error,
    { toolId: string; data: UpdateFunctionRequest }
  >({
    mutationFn: ({ toolId, data }) =>
      apiService.patch<FunctionToolResponse>(
        ENDPOINTS.FUNCTIONS.UPDATE(toolId),
        data
      ),
    onSuccess: (data, variables) => {
      // Invalidate and refetch functions list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.FUNCTIONS });
      // Update the specific function cache
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.FUNCTION(variables.toolId),
      });
    },
  });
}

// Delete function tool
export function useDeleteFunction() {
  const queryClient = useQueryClient();

  return useMutation<DeleteFunctionToolResponse, Error, string>({
    mutationFn: (toolId: string) =>
      apiService.delete<DeleteFunctionToolResponse>(
        ENDPOINTS.FUNCTIONS.DELETE(toolId)
      ),
    onSuccess: () => {
      // Invalidate and refetch functions list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.FUNCTIONS });
    },
  });
}

// Helper hook to get agency info (reuse from agents)
export function useAgencyInfo() {
  return useQuery({
    queryKey: ["agency-info"],
    queryFn: () => apiService.get(ENDPOINTS.CLIENT.AGENCY_INFO),
  });
}
