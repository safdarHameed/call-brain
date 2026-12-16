import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

// Types for client settings
export interface ClientSettings {
  hasTwilioCredentials: boolean;
  isConfigured: boolean;
  accountSid: string | null; // First 10 characters + "..." (null if not configured)
  agency: {
    email: string;
    selectedProvider: "retell" | "vapi";
    isConfigured: boolean;
  };
  // New calendar settings
  calendarId?: string | null;
  bookingTag?: string | null;
}

export interface TwilioCredentials {
  accountSid: string;
  authToken: string;
}

export interface TwilioTestResult {
  valid: boolean;
  phoneNumberCount?: number;
  error?: string;
}

export interface ClientSettingsResponse {
  success: boolean;
  data: ClientSettings;
  message: string;
}

export interface UpdateSettingsRequest {
  twilioCredentials: TwilioCredentials;
}

export interface UpdateSettingsResponse {
  success: boolean;
  data: {
    hasTwilioCredentials: boolean;
    isConfigured: boolean;
    accountSid: string;
  };
  message: string;
}

export interface UpdateCalendarRequest {
  calendarId?: string;
  bookingTag?: string | null;
}

export interface UpdateCalendarResponse {
  success: boolean;
  data: {
    calendarId: string | null;
    bookingTag: string | null;
  };
  message: string;
}

export interface TestTwilioResponse {
  success: boolean;
  data: TwilioTestResult;
  message: string;
}

// Query keys
const QUERY_KEYS = {
  CLIENT_SETTINGS: ["client-settings"] as const,
};

// Get client settings
export function useClientSettings() {
  return useQuery<ClientSettingsResponse>({
    queryKey: QUERY_KEYS.CLIENT_SETTINGS,
    queryFn: () =>
      apiService.get<ClientSettingsResponse>(ENDPOINTS.CLIENT.SETTINGS),
  });
}

// Update client settings (Twilio credentials)
export function useUpdateClientSettings() {
  const queryClient = useQueryClient();

  return useMutation<UpdateSettingsResponse, Error, UpdateSettingsRequest>({
    mutationFn: (data: UpdateSettingsRequest) =>
      apiService.put<UpdateSettingsResponse>(ENDPOINTS.CLIENT.SETTINGS, data),
    onSuccess: () => {
      // Invalidate and refetch client settings
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CLIENT_SETTINGS });
    },
  });
}

// Update calendar settings (calendarId and bookingTag)
export function useUpdateCalendarSettings() {
  const queryClient = useQueryClient();

  return useMutation<UpdateCalendarResponse, Error, UpdateCalendarRequest>({
    mutationFn: (data: UpdateCalendarRequest) =>
      apiService.put<UpdateCalendarResponse>(
        ENDPOINTS.CLIENT.UPDATE_CALENDAR,
        data
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CLIENT_SETTINGS });
      queryClient.invalidateQueries({ queryKey: ["ghl", "calendars"] });
    },
  });
}

// Test Twilio credentials
export function useTestTwilioCredentials() {
  return useMutation<TestTwilioResponse, Error, TwilioCredentials>({
    mutationFn: (credentials: TwilioCredentials) =>
      apiService.post<TestTwilioResponse>(
        ENDPOINTS.CLIENT.TEST_TWILIO,
        credentials
      ),
  });
}

// Delete Twilio credentials
export function useDeleteTwilioCredentials() {
  const queryClient = useQueryClient();

  return useMutation<{ success: boolean; message: string }, Error, void>({
    mutationFn: () =>
      apiService.delete<{ success: boolean; message: string }>(
        ENDPOINTS.CLIENT.DELETE_TWILIO
      ),
    onSuccess: () => {
      // Invalidate and refetch client settings
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CLIENT_SETTINGS });
    },
  });
}
