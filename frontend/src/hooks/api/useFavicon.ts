import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { FaviconUploadResponse, FaviconUploadData } from "@/types/favicon";

// Query keys
export const FAVICON_QUERY_KEYS = {
  all: ["favicon"] as const,
  upload: () => [...FAVICON_QUERY_KEYS.all, "upload"] as const,
};

// Upload favicon hook
export function useUploadFavicon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      data: FaviconUploadData
    ): Promise<FaviconUploadResponse> => {
      const formData = new FormData();
      formData.append("favicon", data.file);

      return await apiService.post<FaviconUploadResponse>(
        ENDPOINTS.AGENCY.FAVICON_UPLOAD,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
    },
    onSuccess: () => {
      // Invalidate agency settings cache to refresh favicon
      queryClient.invalidateQueries({ queryKey: ["agency-settings"] });
      queryClient.invalidateQueries({ queryKey: ["agency-branding"] });
    },
  });
}
