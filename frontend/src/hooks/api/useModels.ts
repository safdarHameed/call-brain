import { useQuery } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

export interface ModelProvider {
  value: string;
  label: string;
}

export interface VoiceProvider {
  value: string;
  label: string;
}

export interface ModelsResponse {
  success: boolean;
  data: {
    provider?: string;
    modelProviders?: ModelProvider[];
    models?: Record<string, string[]>; // All models for the provider
    voiceProviders?: VoiceProvider[]; // ✅ Add voice providers
    voices?: Record<string, string[]>; // ✅ Add voices for each provider
  };
}

export function useSupportedModels() {
  return useQuery({
    queryKey: ["models"], // ✅ Remove provider from query key since it's determined by agency
    queryFn: async () => {
      const res = await apiService.get<ModelsResponse>(ENDPOINTS.MODELS.LIST);
      return res;
    },
    enabled: true,
  });
}

// ✅ Remove useModelsByProvider - not needed anymore
