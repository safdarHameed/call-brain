import { useQuery } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { useAuth } from "@/contexts/AuthContext";

export interface ResourceUsage {
  used: number;
  limit: number;
}

export interface ClientUsageData {
  // Call usage (existing)
  monthly_plan: { limit: number; used: number; remaining: number };
  addon_credits: {
    total_purchased: number;
    total_used: number;
    remaining: number;
  };
  total: { limit: number; used: number; remaining: number };
  overage: number;
  status: string;
  reset_date: string | null;

  // Resource usage (new)
  resources: {
    voice_agents: ResourceUsage;
    phone_numbers: ResourceUsage;
    knowledge_bases: ResourceUsage;
    functions: ResourceUsage;
    files: ResourceUsage;
  };

  // Plan info (new)
  plan: {
    name: string;
    limits: {
      voice_agents: number;
      phone_numbers: number;
      knowledge_bases: number;
      functions: number;
      files: number;
      monthly_minutes: number;
    };
  };
}

export interface ClientUsageResponse {
  success: boolean;
  data: ClientUsageData;
  message: string;
}

export interface AgencyUsageData {
  clientId: string;
  clientEmail: string;
  usage: ClientUsageData;
}

export interface AgencyUsageResponse {
  success: boolean;
  data: AgencyUsageData[];
  message: string;
}

// Get client usage
export function useClientUsage() {
  const { state } = useAuth();
  const isClient = state.user?.role === "client";

  return useQuery<ClientUsageResponse>({
    queryKey: ["client-usage"],
    queryFn: () => apiService.get<ClientUsageResponse>("/usage/me"),
    staleTime: 1 * 60 * 1000, // 1 minute cache
    refetchOnWindowFocus: true,
    enabled: isClient, // Only fetch for client users
  });
}

// Get agency usage (for all clients)
export function useAgencyUsage() {
  const { state } = useAuth();
  const isAgency = state.user?.role === "agency";

  return useQuery<AgencyUsageResponse>({
    queryKey: ["agency-usage"],
    queryFn: () => apiService.get<AgencyUsageResponse>("/usage/agency"),
    staleTime: 1 * 60 * 1000, // 1 minute cache
    refetchOnWindowFocus: true,
    enabled: isAgency, // Only fetch for agency users
  });
}
