import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  AgencySettingsResponse,
  UpdateAgencySettingsRequest,
  UpdateAgencySettingsResponse,
  UpdateElevenLabsSettingRequest,
  UpdateElevenLabsSettingResponse,
} from "@/types/agencySettings";

// Query keys
const QUERY_KEYS = {
  AGENCY_SETTINGS: ["agency-settings"] as const,
};

// Get agency settings
export function useAgencySettings() {
  return useQuery<AgencySettingsResponse>({
    queryKey: QUERY_KEYS.AGENCY_SETTINGS,
    queryFn: () =>
      apiService.get<AgencySettingsResponse>(ENDPOINTS.AGENCY.SETTINGS),
  });
}

// Update agency settings
export function useUpdateAgencySettings() {
  const queryClient = useQueryClient();

  return useMutation<
    UpdateAgencySettingsResponse,
    Error,
    UpdateAgencySettingsRequest
  >({
    mutationFn: (data: UpdateAgencySettingsRequest) =>
      apiService.put<UpdateAgencySettingsResponse>(
        ENDPOINTS.AGENCY.SETTINGS,
        data
      ),
    onSuccess: () => {
      // Invalidate and refetch agency settings
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AGENCY_SETTINGS });
    },
  });
}

// Update ElevenLabs setting only
export function useUpdateElevenLabsSetting() {
  const queryClient = useQueryClient();

  return useMutation<
    UpdateElevenLabsSettingResponse,
    Error,
    UpdateElevenLabsSettingRequest
  >({
    mutationFn: (data: UpdateElevenLabsSettingRequest) =>
      apiService.put<UpdateElevenLabsSettingResponse>(
        ENDPOINTS.AGENCY.ELEVENLABS_SETTING,
        data
      ),
    onSuccess: () => {
      // Invalidate and refetch agency settings
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AGENCY_SETTINGS });
    },
  });
}
