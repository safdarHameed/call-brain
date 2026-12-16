import { useState } from "react";
import { apiService } from "../../services/api/base";
import { ENDPOINTS } from "../../services/api/endpoints";

export interface Domain {
  domain: string;
  status: "pending" | "active" | "error";
  connectedAt: string;
  lastVerified: string;
  dnsInstructions: {
    type: "A" | "CNAME";
    name: string;
    value: string;
  };
}

export interface DomainStatus {
  domain: string;
  status: "pending" | "active" | "error";
  dnsConfigured: boolean;
  dnsInstructions: {
    type: "A" | "CNAME";
    name: string;
    value: string;
  };
  connectedAt: string;
  lastVerified: string;
}

export interface DomainInfo {
  currentDomain: Domain | null;
  activeDomainType: "platform" | "custom";
  platformDomain: string;
  hasCustomDomain: boolean;
}

export interface UpdatePlatformSubdomainResponse {
  customDomain: string;
  message: string;
}

export interface ConnectDomainResponse {
  domain: string;
  status: "pending";
  dnsInstructions: {
    type: "A" | "CNAME";
    name: string;
    value: string;
  };
  message: string;
}

export interface DisconnectDomainResponse {
  domain: string;
  message: string;
}

export interface VerifyDomainResponse {
  domain: string;
  isConfigured: boolean;
  misconfigured: boolean;
  status: string;
  config: any;
}

export interface DomainConfigResponse {
  domain: string;
  instructions: Array<{
    type: "A" | "CNAME" | "TXT";
    name: string;
    value: string;
  }>;
  config: any;
  isConfigured: boolean;
  misconfigured: boolean;
  error?: string;
}

export const useDomains = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connectDomain = async (
    domain: string
  ): Promise<ConnectDomainResponse | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiService.post(
        ENDPOINTS.DOMAINS.CONNECT,
        {
          domain,
        },
        {
          timeout: 45000, // 45 seconds for domain connection
        }
      );

      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error?.message || "Failed to connect domain");
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.message ||
        "Failed to connect domain";
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const verifyDomain = async (
    domain: string,
    slug?: string
  ): Promise<VerifyDomainResponse | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiService.post(
        ENDPOINTS.DOMAINS.VERIFY,
        {
          domain,
          slug,
        },
        {
          timeout: 45000, // 45 seconds for domain verification
        }
      );

      if (response.success) {
        return response.data;
      } else {
        // Handle the error response structure properly
        const errorMessage =
          response.error?.message || "Failed to verify domain";
        setError(errorMessage);
        throw new Error(errorMessage);
      }
    } catch (err: any) {
      // Handle different error formats
      let errorMessage = "Failed to verify domain";

      if (err.response?.data?.error?.message) {
        errorMessage = err.response.data.error.message;
      } else if (err.message) {
        errorMessage = err.message;
      } else if (typeof err === "string") {
        errorMessage = err;
      }

      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const getDomainStatus = async (
    domain: string
  ): Promise<DomainStatus | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiService.get(ENDPOINTS.DOMAINS.STATUS(domain));

      if (response.success) {
        return response.data;
      } else {
        throw new Error(
          response.error?.message || "Failed to get domain status"
        );
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.message ||
        "Failed to get domain status";
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const getDomainConfig = async (
    domain: string
  ): Promise<DomainConfigResponse | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiService.get(ENDPOINTS.DOMAINS.CONFIG(domain));

      if (response.success) {
        return response.data;
      } else {
        throw new Error(
          response.error?.message || "Failed to get domain configuration"
        );
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.message ||
        "Failed to get domain configuration";
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const disconnectDomain = async (
    domain: string
  ): Promise<DisconnectDomainResponse | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiService.delete(
        ENDPOINTS.DOMAINS.DISCONNECT(domain)
      );

      if (response.success) {
        return response.data;
      } else {
        throw new Error(
          response.error?.message || "Failed to disconnect domain"
        );
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.message ||
        "Failed to disconnect domain";
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const getDomainInfo = async (): Promise<DomainInfo | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiService.get(ENDPOINTS.DOMAINS.LIST);

      if (response.success) {
        return response.data;
      } else {
        throw new Error(
          response.error?.message || "Failed to get domain information"
        );
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.message ||
        "Failed to get domain information";
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const updatePlatformSubdomain = async (
    subdomain: string
  ): Promise<UpdatePlatformSubdomainResponse | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiService.put(
        ENDPOINTS.DOMAINS.UPDATE_PLATFORM_SUBDOMAIN,
        { subdomain }
      );

      if (response.success) {
        return response.data;
      } else {
        throw new Error(
          response.error?.message || "Failed to update platform subdomain"
        );
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.message ||
        "Failed to update platform subdomain";
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => {
    setError(null);
  };

  return {
    // Methods
    connectDomain,
    verifyDomain,
    getDomainStatus,
    getDomainConfig,
    disconnectDomain,
    getDomainInfo,
    updatePlatformSubdomain,
    clearError,

    // State
    loading,
    error,
  };
};
