import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  StructuredOutput,
  StructuredOutputListResponse,
  StructuredOutputResponse,
  CreateStructuredOutputRequest,
  UpdateStructuredOutputRequest,
} from "@/types/structuredOutputs";

// Query keys
export const STRUCTURED_OUTPUTS_QUERY_KEYS = {
  all: ["structured-outputs"] as const,
  lists: () => [...STRUCTURED_OUTPUTS_QUERY_KEYS.all, "list"] as const,
  details: () => [...STRUCTURED_OUTPUTS_QUERY_KEYS.all, "detail"] as const,
  detail: (id: string) => [...STRUCTURED_OUTPUTS_QUERY_KEYS.details(), id] as const,
};

// List structured outputs hook
export function useStructuredOutputs() {
  return useQuery<StructuredOutputListResponse>({
    queryKey: STRUCTURED_OUTPUTS_QUERY_KEYS.lists(),
    queryFn: () =>
      apiService.get<StructuredOutputListResponse>(
        ENDPOINTS.STRUCTURED_OUTPUTS.LIST
      ),
  });
}

// Get single structured output hook
export function useStructuredOutput(id: string) {
  return useQuery<StructuredOutputResponse>({
    queryKey: STRUCTURED_OUTPUTS_QUERY_KEYS.detail(id),
    queryFn: () =>
      apiService.get<StructuredOutputResponse>(
        ENDPOINTS.STRUCTURED_OUTPUTS.GET(id)
      ),
    enabled: !!id,
  });
}

// Create structured output mutation
export function useCreateStructuredOutput() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateStructuredOutputRequest) =>
      apiService.post<StructuredOutputResponse>(
        ENDPOINTS.STRUCTURED_OUTPUTS.CREATE,
        data
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: STRUCTURED_OUTPUTS_QUERY_KEYS.lists(),
      });
    },
  });
}

// Update structured output mutation
export function useUpdateStructuredOutput() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: UpdateStructuredOutputRequest;
    }) =>
      apiService.patch<StructuredOutputResponse>(
        ENDPOINTS.STRUCTURED_OUTPUTS.UPDATE(id),
        data
      ),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: STRUCTURED_OUTPUTS_QUERY_KEYS.lists(),
      });
      queryClient.invalidateQueries({
        queryKey: STRUCTURED_OUTPUTS_QUERY_KEYS.detail(variables.id),
      });
    },
  });
}

// Delete structured output mutation
export function useDeleteStructuredOutput() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiService.delete(ENDPOINTS.STRUCTURED_OUTPUTS.DELETE(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: STRUCTURED_OUTPUTS_QUERY_KEYS.lists(),
      });
    },
  });
}

