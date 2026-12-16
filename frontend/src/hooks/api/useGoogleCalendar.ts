import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

// Types
export interface GoogleCalendarStatus {
  connected: boolean;
  email?: string;
  selectedCalendarId?: string;
  needsReauth?: boolean;
  connectedAt?: string;
}

export interface GoogleCalendar {
  id: string;
  name: string;
  description?: string;
  primary: boolean;
  accessRole: string;
  backgroundColor?: string;
  timeZone?: string;
}

// Query keys
export const GOOGLE_CALENDAR_QUERY_KEYS = {
  status: ["google-calendar-status"],
  calendars: ["google-calendar-calendars"],
};

/**
 * Hook to get Google Calendar connection status
 */
export function useGoogleCalendarStatus() {
  return useQuery<GoogleCalendarStatus>({
    queryKey: GOOGLE_CALENDAR_QUERY_KEYS.status,
    queryFn: async () => {
      const response = await apiService.get<{ success: boolean; data: GoogleCalendarStatus }>(
        ENDPOINTS.GOOGLE_CALENDAR.STATUS
      );
      return response.data;
    },
    staleTime: 30 * 1000, // 30 seconds
  });
}

/**
 * Hook to get list of Google Calendars
 */
export function useGoogleCalendars(enabled: boolean = true) {
  return useQuery<GoogleCalendar[]>({
    queryKey: GOOGLE_CALENDAR_QUERY_KEYS.calendars,
    queryFn: async () => {
      const response = await apiService.get<{ success: boolean; data: { calendars: GoogleCalendar[] } }>(
        ENDPOINTS.GOOGLE_CALENDAR.CALENDARS
      );
      return response.data.calendars;
    },
    enabled,
    staleTime: 60 * 1000, // 1 minute
  });
}

/**
 * Hook to initiate Google Calendar connection
 */
export function useGoogleCalendarInstall() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiService.get<{ success: boolean; data: { authUrl: string } }>(
        ENDPOINTS.GOOGLE_CALENDAR.INSTALL
      );
      return response.data;
    },
    onSuccess: (data) => {
      // Redirect to Google OAuth
      if (data.authUrl) {
        window.location.href = data.authUrl;
      }
    },
  });
}

/**
 * Hook to update selected calendar
 */
export function useUpdateSelectedCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (calendarId: string) => {
      const response = await apiService.patch(
        ENDPOINTS.GOOGLE_CALENDAR.UPDATE_CALENDAR,
        { calendarId }
      );
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: GOOGLE_CALENDAR_QUERY_KEYS.status });
    },
  });
}

/**
 * Hook to disconnect Google Calendar
 */
export function useGoogleCalendarDisconnect() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiService.post(
        ENDPOINTS.GOOGLE_CALENDAR.DISCONNECT
      );
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: GOOGLE_CALENDAR_QUERY_KEYS.status });
      queryClient.invalidateQueries({ queryKey: GOOGLE_CALENDAR_QUERY_KEYS.calendars });
    },
  });
}

