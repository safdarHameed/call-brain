import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { AgencyClientsResponse } from "@/types/clients";
import { AgencyClient } from "@/types/clients";

// Type for successResponse format
interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

// Query keys
const QUERY_KEYS = {
  AGENCY_CLIENTS: ["agency-clients"] as const,
};

// Get agency clients
export function useAgencyClients() {
  return useQuery<AgencyClientsResponse>({
    queryKey: QUERY_KEYS.AGENCY_CLIENTS,
    queryFn: () =>
      apiService.get<AgencyClientsResponse>(ENDPOINTS.AGENCY.CLIENTS),
  });
}

export interface CreateClientPayload {
  email: string;
  password: string;
  locationId: string; // Add locationId field
  agentProvider: string;
}

export interface ChangeClientPasswordPayload {
  clientId: string;
  newPassword: string;
}

export interface ChangeClientPasswordResponse {
  clientId: string;
  clientEmail: string;
  message: string;
}

export function useCreateClient() {
  const queryClient = useQueryClient();
  return useMutation<AgencyClient, Error, CreateClientPayload>({
    mutationFn: async (payload) => {
      const response = await apiService.post<
        SuccessResponse<{ client: AgencyClient }> | { client: AgencyClient }
      >(ENDPOINTS.AGENCY.CLIENTS, payload);
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      const data =
        (response as SuccessResponse<{ client: AgencyClient }>).data ||
        response;
      return data.client;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agency-clients"] });
    },
  });
}

// Change client password
export function useChangeClientPassword() {
  const queryClient = useQueryClient();
  return useMutation<
    ChangeClientPasswordResponse,
    Error,
    ChangeClientPasswordPayload
  >({
    mutationFn: async (payload) => {
      const response = await apiService.put<
        | SuccessResponse<ChangeClientPasswordResponse>
        | ChangeClientPasswordResponse
      >(ENDPOINTS.CLIENT.CHANGE_PASSWORD, payload);
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      const data =
        (response as SuccessResponse<ChangeClientPasswordResponse>).data ||
        response;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agency-clients"] });
    },
  });
}

// Delete client
export function useDeleteClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (clientId: string) =>
      apiService.delete(ENDPOINTS.AGENCY.DELETE_CLIENT(clientId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agency-clients"] });
    },
  });
}

export interface UpdateClientLocationIdPayload {
  locationId: string;
}

export interface UpdateClientLocationIdResponse {
  client: {
    id: string;
    email: string;
    locationId: string;
  };
}

export function useUpdateClientLocationId() {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateClientLocationIdResponse,
    Error,
    { clientId: string; locationId: string }
  >({
    mutationFn: async ({ clientId, locationId }) => {
      const response = await apiService.put<
        | SuccessResponse<UpdateClientLocationIdResponse>
        | UpdateClientLocationIdResponse
      >(ENDPOINTS.AGENCY.UPDATE_CLIENT_LOCATION_ID(clientId), { locationId });
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      const result =
        (response as SuccessResponse<UpdateClientLocationIdResponse>).data ||
        response;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agency-clients"] });
    },
  });
}

export interface ToggleClientStatusResponse {
  client: {
    id: string;
    email: string;
    isActive: boolean;
  };
}

export function useToggleClientStatus() {
  const queryClient = useQueryClient();
  return useMutation<ToggleClientStatusResponse, Error, string>({
    mutationFn: async (clientId) => {
      const response = await apiService.patch<
        | SuccessResponse<ToggleClientStatusResponse>
        | ToggleClientStatusResponse
      >(ENDPOINTS.AGENCY.TOGGLE_CLIENT_STATUS(clientId));
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      const result =
        (response as SuccessResponse<ToggleClientStatusResponse>).data ||
        response;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agency-clients"] });
    },
  });
}

export interface ResendInvitationResponse {
  message: string;
  email: string;
}

export function useResendClientInvitation() {
  return useMutation<ResendInvitationResponse, Error, string>({
    mutationFn: async (clientId) => {
      const response = await apiService.post<
        | SuccessResponse<ResendInvitationResponse>
        | ResendInvitationResponse
      >(ENDPOINTS.AGENCY.RESEND_INVITATION(clientId));
      // Handle successResponse format: { success: true, data: {...}, message: "..." }
      const result =
        (response as SuccessResponse<ResendInvitationResponse>).data ||
        response;
      return result;
    },
  });
}
