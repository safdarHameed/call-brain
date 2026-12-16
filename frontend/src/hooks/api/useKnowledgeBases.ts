/**
 * Knowledge Bases API Hooks
 * React Query hooks for knowledge base management operations
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  KnowledgeBase,
  KnowledgeBasesListResponse,
  KnowledgeBaseResponse,
  KnowledgeBaseDeleteResponse,
  CreateKnowledgeBaseRequest,
  UpdateKnowledgeBaseRequest,
} from "@/types/knowledgebase";

// Query keys
export const KNOWLEDGE_BASES_QUERY_KEYS = {
  all: ["knowledge-bases"] as const,
  lists: () => [...KNOWLEDGE_BASES_QUERY_KEYS.all, "list"] as const,
  list: (filters: Record<string, any>) =>
    [...KNOWLEDGE_BASES_QUERY_KEYS.lists(), { filters }] as const,
  details: () => [...KNOWLEDGE_BASES_QUERY_KEYS.all, "detail"] as const,
  detail: (id: string) =>
    [...KNOWLEDGE_BASES_QUERY_KEYS.details(), id] as const,
};

// List knowledge bases hook
export function useKnowledgeBases() {
  return useQuery({
    queryKey: KNOWLEDGE_BASES_QUERY_KEYS.lists(),
    queryFn: async (): Promise<KnowledgeBasesListResponse> => {
      return await apiService.get<KnowledgeBasesListResponse>(
        ENDPOINTS.KNOWLEDGE_BASES.LIST
      );
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Get single knowledge base hook
export function useKnowledgeBase(kbId: string) {
  return useQuery({
    queryKey: KNOWLEDGE_BASES_QUERY_KEYS.detail(kbId),
    queryFn: async (): Promise<KnowledgeBaseResponse> => {
      return await apiService.get<KnowledgeBaseResponse>(
        ENDPOINTS.KNOWLEDGE_BASES.GET(kbId)
      );
    },
    enabled: !!kbId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Create knowledge base hook
export function useCreateKnowledgeBase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      data: CreateKnowledgeBaseRequest
    ): Promise<KnowledgeBaseResponse> => {
      return await apiService.post<KnowledgeBaseResponse>(
        ENDPOINTS.KNOWLEDGE_BASES.CREATE,
        data
      );
    },
    onSuccess: () => {
      // Invalidate and refetch knowledge bases list
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.lists(),
      });
    },
  });
}

// Update knowledge base hook
export function useUpdateKnowledgeBase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      kbId,
      data,
    }: {
      kbId: string;
      data: UpdateKnowledgeBaseRequest;
    }): Promise<KnowledgeBaseResponse> => {
      return await apiService.patch<KnowledgeBaseResponse>(
        ENDPOINTS.KNOWLEDGE_BASES.UPDATE(kbId),
        data
      );
    },
    onSuccess: (_, { kbId }) => {
      // Invalidate and refetch knowledge bases list
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.lists(),
      });
      // Invalidate the specific knowledge base
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.detail(kbId),
      });
    },
  });
}

// Delete knowledge base hook
export function useDeleteKnowledgeBase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (kbId: string): Promise<KnowledgeBaseDeleteResponse> => {
      return await apiService.delete<KnowledgeBaseDeleteResponse>(
        ENDPOINTS.KNOWLEDGE_BASES.DELETE(kbId)
      );
    },
    onSuccess: (_, kbId) => {
      // Invalidate and refetch knowledge bases list
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.lists(),
      });
      // Remove the specific knowledge base from cache
      queryClient.removeQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.detail(kbId),
      });
    },
  });
}

// Add sources to knowledge base hook
export function useAddKnowledgeBaseSources() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      kbId,
      data,
    }: {
      kbId: string;
      data: {
        texts?: Array<{ title: string; text: string }>;
        urls?: string[];
        fileIds?: string[];
      };
    }): Promise<KnowledgeBaseResponse> => {
      return await apiService.post<KnowledgeBaseResponse>(
        ENDPOINTS.KNOWLEDGE_BASES.ADD_SOURCES(kbId),
        data
      );
    },
    onSuccess: (_, { kbId }) => {
      // Invalidate and refetch knowledge bases list
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.lists(),
      });
      // Invalidate the specific knowledge base
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.detail(kbId),
      });
    },
  });
}

// Delete source from knowledge base hook
export function useDeleteKnowledgeBaseSource() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      kbId,
      sourceId,
    }: {
      kbId: string;
      sourceId: string;
    }): Promise<KnowledgeBaseResponse> => {
      return await apiService.delete<KnowledgeBaseResponse>(
        ENDPOINTS.KNOWLEDGE_BASES.DELETE_SOURCE(kbId, sourceId)
      );
    },
    onSuccess: (_, { kbId }) => {
      // Invalidate and refetch knowledge bases list
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.lists(),
      });
      // Invalidate the specific knowledge base
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASES_QUERY_KEYS.detail(kbId),
      });
    },
  });
}

// Agency info hook (reused from files)
export function useAgencyInfo() {
  return useQuery({
    queryKey: ["agency-info"],
    queryFn: async () => {
      return await apiService.get(ENDPOINTS.CLIENT.AGENCY_INFO);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}
