import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

// Types
export interface GhlInstalledLocation {
  _id: string;
  name: string;
  address: string;
  isInstalled: boolean;
}

export interface GhlInstalledLocationsResponse {
  success: boolean;
  data: {
    installedLocations: GhlInstalledLocation[];
    newLocations: GhlInstalledLocation[];
    totalCount: number;
    installToFutureLocations: boolean;
  };
}

export interface GhlCalendarListResponse {
  success: boolean;
  data:
    | {
        calendars: Array<any>;
      }
    | any;
}

export interface GhlCustomField {
  id: string;
  name: string;
  dataType?: string;
  fieldKey?: string;
  options?: string[];
}

export interface GhlCustomFieldListResponse {
  success: boolean;
  data: {
    customFields: GhlCustomField[];
    locationId?: string;
  };
  message?: string;
}

export interface GhlCustomFieldResponse {
  success: boolean;
  data: {
    customField: GhlCustomField;
    locationId?: string;
  };
  message: string;
}

export interface CreateGhlCustomFieldRequest {
  name: string;
  dataType?: string;
  group?: string;
  fieldKey?: string;
}

// Hooks
export function useGhlInstall(redirectUrl?: string) {
  return useMutation({
    mutationFn: async () => {
      // Build complete redirect URL if not provided
      const completeRedirectUrl =
        redirectUrl || `${window.location.origin}/agency/integrations`;

      // Build URL with redirectUrl query parameter
      const installUrl = `${
        ENDPOINTS.GHL.INSTALL
      }?redirectUrl=${encodeURIComponent(completeRedirectUrl)}`;

      // Call backend to get GHL authorization URL
      const res = await apiService.get<{ authorizationUrl: string }>(
        installUrl
      );
      const url =
        (res as any).authorizationUrl ||
        (res as any)?.data?.authorizationUrl ||
        (res as any)?.authorizationUrl;
      if (!url) throw new Error("Failed to get authorization URL");
      // Open in new tab
      window.open(url, "_blank");
    },
  });
}

export function useGhlInstalledLocations() {
  return useQuery({
    queryKey: ["ghl", "installed-locations"],
    queryFn: async () => {
      const res = await apiService.get<GhlInstalledLocationsResponse>(
        ENDPOINTS.GHL.INSTALLED_LOCATIONS
      );
      return res;
    },
    enabled: true, // You might want to make this conditional
    retry: (failureCount, error: any) => {
      // Don't retry if it's a GHL token expired error or not installed error
      if (
        error?.response?.data?.code === "GHL_TOKEN_EXPIRED" ||
        error?.response?.data?.code === "GHL_NOT_INSTALLED"
      ) {
        return false;
      }
      // Otherwise, use default retry logic (3 attempts)
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

export function useClientCalendars(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["ghl", "calendars"],
    queryFn: async () => {
      const res = await apiService.get<GhlCalendarListResponse>(
        ENDPOINTS.GHL.CALENDARS
      );
      return res;
    },
    enabled: options?.enabled ?? true,
    retry: (failureCount, error: any) => {
      // Don't retry if it's a GHL token expired error or not installed error
      if (
        error?.response?.data?.code === "GHL_TOKEN_EXPIRED" ||
        error?.response?.data?.code === "GHL_NOT_INSTALLED"
      ) {
        return false;
      }
      // Otherwise, use default retry logic (3 attempts)
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

export function useGhlCustomFields(options?: { enabled?: boolean }) {
  return useQuery<GhlCustomField[]>({
    queryKey: ["ghl", "custom-fields"],
    queryFn: async () => {
      const res = await apiService.get<GhlCustomFieldListResponse>(
        ENDPOINTS.GHL.CUSTOM_FIELDS
      );
      const list = res?.data?.customFields || [];
      return Array.isArray(list) ? list : [];
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    enabled: options?.enabled ?? true,
    retry: (failureCount, error: any) => {
      if (
        error?.response?.data?.code === "GHL_TOKEN_EXPIRED" ||
        error?.response?.data?.code === "GHL_NOT_INSTALLED"
      ) {
        return false;
      }
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

export function useCreateGhlCustomField() {
  const queryClient = useQueryClient();

  return useMutation<GhlCustomField, any, CreateGhlCustomFieldRequest>({
    mutationFn: async (payload) => {
      const res = await apiService.post<GhlCustomFieldResponse>(
        ENDPOINTS.GHL.CUSTOM_FIELDS,
        payload
      );
      const field = res?.data?.customField;
      if (!field) {
        throw new Error("Failed to create custom field");
      }
      return field;
    },
    onSuccess: (newField) => {
      queryClient.setQueryData<GhlCustomField[]>(
        ["ghl", "custom-fields"],
        (prev) => {
          const existing = prev || [];
          const alreadyExists = existing.some(
            (field) => field.id === newField.id
          );
          if (alreadyExists) {
            return existing.map((field) =>
              field.id === newField.id ? newField : field
            );
          }
          return [...existing, newField];
        }
      );
    },
  });
}
