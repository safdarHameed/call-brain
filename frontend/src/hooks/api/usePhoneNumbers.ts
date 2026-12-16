import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  AvailablePhoneNumbersResponse,
  OwnedPhoneNumbersResponse,
  RegisteredPhoneNumbersResponse,
  RegisterPhoneNumberResponse,
  AssignToAgentResponse,
  UnassignFromAgentResponse,
  UpdatePhoneNumberResponse,
  BuyPhoneNumberResponse,
  DeletePhoneNumberResponse,
  RegisterPhoneNumberRequest,
  AssignToAgentRequest,
  UnassignFromAgentRequest,
  UpdatePhoneNumberRequest,
  BuyPhoneNumberRequest,
  AvailablePhoneNumbersParams,
} from "@/types/phoneNumbers";

// Query keys
const QUERY_KEYS = {
  PHONE_NUMBERS: ["phone-numbers"] as const,
  AVAILABLE: ["phone-numbers", "available"] as const,
  OWNED: ["phone-numbers", "owned"] as const,
  REGISTERED: ["phone-numbers", "registered"] as const,
  PHONE_NUMBER: (id: string) => ["phone-numbers", id] as const,
};

// Get available phone numbers for purchase
export function useAvailablePhoneNumbers(params?: AvailablePhoneNumbersParams) {
  const queryParams = new URLSearchParams();
  if (params?.countryCode)
    queryParams.append("countryCode", params.countryCode);
  if (params?.numberType) queryParams.append("numberType", params.numberType);
  if (params?.limit) queryParams.append("limit", params.limit.toString());

  const queryString = queryParams.toString();
  const url = queryString
    ? `${ENDPOINTS.PHONE_NUMBERS.AVAILABLE}?${queryString}`
    : ENDPOINTS.PHONE_NUMBERS.AVAILABLE;

  return useQuery<AvailablePhoneNumbersResponse>({
    queryKey: [...QUERY_KEYS.AVAILABLE, params],
    queryFn: () => apiService.get<AvailablePhoneNumbersResponse>(url),
    enabled: false, // Only fetch when explicitly requested
  });
}

// Get owned phone numbers from Twilio
export function useOwnedPhoneNumbers() {
  return useQuery<OwnedPhoneNumbersResponse>({
    queryKey: QUERY_KEYS.OWNED,
    queryFn: () =>
      apiService.get<OwnedPhoneNumbersResponse>(ENDPOINTS.PHONE_NUMBERS.OWNED),
  });
}

// Get registered phone numbers in the system
export function useRegisteredPhoneNumbers() {
  return useQuery<RegisteredPhoneNumbersResponse>({
    queryKey: QUERY_KEYS.REGISTERED,
    queryFn: () =>
      apiService.get<RegisteredPhoneNumbersResponse>(
        ENDPOINTS.PHONE_NUMBERS.LIST
      ),
  });
}

// Get single phone number details
export function usePhoneNumber(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.PHONE_NUMBER(id),
    queryFn: () => apiService.get(ENDPOINTS.PHONE_NUMBERS.GET(id)),
    enabled: !!id,
  });
}

// Register a phone number with AI provider
export function useRegisterPhoneNumber() {
  const queryClient = useQueryClient();

  return useMutation<
    RegisterPhoneNumberResponse,
    Error,
    RegisterPhoneNumberRequest
  >({
    mutationFn: (data: RegisterPhoneNumberRequest) =>
      apiService.post<RegisterPhoneNumberResponse>(
        ENDPOINTS.PHONE_NUMBERS.REGISTER,
        data
      ),
    onSuccess: () => {
      // Invalidate and refetch phone numbers lists
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.REGISTERED });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.OWNED });
    },
  });
}

// Assign phone number to agent
export function useAssignToAgent() {
  const queryClient = useQueryClient();

  return useMutation<AssignToAgentResponse, Error, AssignToAgentRequest>({
    mutationFn: (data: AssignToAgentRequest) =>
      apiService.post<AssignToAgentResponse>(
        ENDPOINTS.PHONE_NUMBERS.ASSIGN_TO_AGENT,
        data
      ),
    onSuccess: () => {
      // Invalidate and refetch phone numbers lists
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.REGISTERED });
    },
  });
}

// Unassign phone number from agent
export function useUnassignFromAgent() {
  const queryClient = useQueryClient();

  return useMutation<
    UnassignFromAgentResponse,
    Error,
    UnassignFromAgentRequest
  >({
    mutationFn: (data: UnassignFromAgentRequest) =>
      apiService.post<UnassignFromAgentResponse>(
        ENDPOINTS.PHONE_NUMBERS.UNASSIGN_FROM_AGENT,
        data
      ),
    onSuccess: () => {
      // Invalidate and refetch phone numbers lists
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.REGISTERED });
    },
  });
}

// Update phone number settings
export function useUpdatePhoneNumber() {
  const queryClient = useQueryClient();

  return useMutation<
    UpdatePhoneNumberResponse,
    Error,
    { phoneNumberSid: string; data: UpdatePhoneNumberRequest }
  >({
    mutationFn: ({ phoneNumberSid, data }) =>
      apiService.patch<UpdatePhoneNumberResponse>(
        ENDPOINTS.PHONE_NUMBERS.UPDATE(phoneNumberSid),
        data
      ),
    onSuccess: () => {
      // Invalidate and refetch phone numbers lists
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.REGISTERED });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.OWNED });
    },
  });
}

// Buy a new phone number
export function useBuyPhoneNumber() {
  const queryClient = useQueryClient();

  return useMutation<BuyPhoneNumberResponse, Error, BuyPhoneNumberRequest>({
    mutationFn: (data: BuyPhoneNumberRequest) =>
      apiService.post<BuyPhoneNumberResponse>(
        ENDPOINTS.PHONE_NUMBERS.BUY,
        data
      ),
    onSuccess: () => {
      // Invalidate and refetch phone numbers lists
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.OWNED });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AVAILABLE });
    },
  });
}

// Delete a phone number
export function useDeletePhoneNumber() {
  const queryClient = useQueryClient();

  return useMutation<DeletePhoneNumberResponse, Error, string>({
    mutationFn: (id: string) =>
      apiService.delete<DeletePhoneNumberResponse>(
        ENDPOINTS.PHONE_NUMBERS.DELETE(id)
      ),
    onSuccess: () => {
      // Invalidate and refetch phone numbers lists
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.REGISTERED });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.OWNED });
    },
  });
}
