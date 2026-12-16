/**
 * Files API Hooks
 * React Query hooks for file management operations
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  FileRecord,
  FilesListResponse,
  FileResponse,
  FileUploadResponse,
  FileDeleteResponse,
  FileUploadData,
} from "@/types/files";

// Query keys
export const FILES_QUERY_KEYS = {
  all: ["files"] as const,
  lists: () => [...FILES_QUERY_KEYS.all, "list"] as const,
  list: (filters: Record<string, any>) =>
    [...FILES_QUERY_KEYS.lists(), { filters }] as const,
  details: () => [...FILES_QUERY_KEYS.all, "detail"] as const,
  detail: (id: string) => [...FILES_QUERY_KEYS.details(), id] as const,
};

// List files hook
export function useFiles() {
  return useQuery({
    queryKey: FILES_QUERY_KEYS.lists(),
    queryFn: async (): Promise<FilesListResponse> => {
      return await apiService.get<FilesListResponse>(ENDPOINTS.FILES.LIST);
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Get single file hook
export function useFile(fileId: string) {
  return useQuery({
    queryKey: FILES_QUERY_KEYS.detail(fileId),
    queryFn: async (): Promise<FileResponse> => {
      return await apiService.get<FileResponse>(ENDPOINTS.FILES.GET(fileId));
    },
    enabled: !!fileId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Upload file hook
export function useUploadFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: FileUploadData): Promise<FileUploadResponse> => {
      const formData = new FormData();
      formData.append("file", data.file);

      return await apiService.post<FileUploadResponse>(
        ENDPOINTS.FILES.CREATE,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
    },
    onSuccess: () => {
      // Invalidate and refetch files list
      queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEYS.lists() });
    },
  });
}

// Delete file hook
export function useDeleteFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (fileId: string): Promise<FileDeleteResponse> => {
      return await apiService.delete<FileDeleteResponse>(
        ENDPOINTS.FILES.DELETE(fileId)
      );
    },
    onSuccess: (_, fileId) => {
      // Invalidate and refetch files list
      queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEYS.lists() });
      // Remove the specific file from cache
      queryClient.removeQueries({ queryKey: FILES_QUERY_KEYS.detail(fileId) });
    },
  });
}

// Agency info hook (reused from functions)
export function useAgencyInfo() {
  return useQuery({
    queryKey: ["agency-info"],
    queryFn: async () => {
      return await apiService.get(ENDPOINTS.CLIENT.AGENCY_INFO);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}
