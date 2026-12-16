import { useQuery } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";

interface AgencyBranding {
  companyName: string | null;
  logo: string | null;
  primaryColor: string;
  secondaryColor: string;
  theme: "light" | "dark";
  favicon: string | null;
  websiteTitle: string | null;
  loginLogo: string | null;
  customCss: string | null;
  loaderType: "infinity" | "spinner" | "dots" | "ring" | "ball" | "bars";
  loaderSize: "xs" | "sm" | "md" | "lg";
}

interface AgencyBrandingResponse {
  success: boolean;
  data: {
    domain: string;
    agency: {
      id: string;
      email: string;
      customDomain: string | null;
      connectedDomain: string | null;
      branding: AgencyBranding;
    };
    accessControl: {
      allowedRoles: string[];
      isPlatformDomain: boolean;
      agencyId: string;
    };
  };
  message: string;
}

// Get agency branding by domain (public endpoint)
export const useAgencyBranding = (domain: string) => {
  return useQuery<AgencyBrandingResponse>({
    queryKey: ["agency-branding", domain],
    queryFn: (): Promise<AgencyBrandingResponse> =>
      apiService.get(`/agency/whitelabel/${domain}`),
    enabled:
      !!domain && domain !== "localhost" && !domain.includes("127.0.0.1"),
    staleTime: 10 * 60 * 1000, // 10 minutes
    retry: 1, // Only retry once for 404s
  });
};
