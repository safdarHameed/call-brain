import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { LogoUploadResponse, LogoUploadData } from "@/types/logo";

// Query keys
export const LOGO_QUERY_KEYS = {
  all: ["logo"] as const,
  upload: () => [...LOGO_QUERY_KEYS.all, "upload"] as const,
};

// Upload logo hook
export function useUploadLogo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: LogoUploadData): Promise<LogoUploadResponse> => {
      const formData = new FormData();
      formData.append("logo", data.file);

      return await apiService.post<LogoUploadResponse>(
        ENDPOINTS.AGENCY.LOGO_UPLOAD,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
    },
    onSuccess: () => {
      // Invalidate agency settings cache to refresh logo
      queryClient.invalidateQueries({ queryKey: ["agency-settings"] });
      queryClient.invalidateQueries({ queryKey: ["agency-branding"] });
    },
  });
}
