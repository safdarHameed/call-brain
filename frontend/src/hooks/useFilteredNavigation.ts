import { useMemo } from "react";
import { clientUserNavigationItems } from "@/constants/navigation";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { NavigationItem } from "@/components/ui/unified-sidebar";

/**
 * Hook to get filtered navigation items based on provider
 * Filters out VAPI-only features (like Post Call Analysis) for Retell users
 */
export function useFilteredClientNavigation(): NavigationItem[] {
  const { data: clientSettingsData, isLoading } = useClientSettings();
  const selectedProvider = clientSettingsData?.data?.agency?.selectedProvider;

  return useMemo(() => {
    // Normalize provider to lowercase for comparison
    const normalizedProvider = selectedProvider?.toLowerCase();
    
    // Debug logging (can be removed later)
    if (process.env.NODE_ENV === "development") {
      console.log("[useFilteredNavigation] Provider:", selectedProvider, "Normalized:", normalizedProvider, "Loading:", isLoading);
    }
    
    // While loading or if provider is not set, show all items (including Post Call Analysis)
    // This prevents flickering and assumes VAPI until we know otherwise
    if (isLoading || normalizedProvider === undefined || normalizedProvider === null) {
      return clientUserNavigationItems;
    }
    
    // Show Post Call Analysis only for VAPI users
    if (normalizedProvider === "vapi") {
      return clientUserNavigationItems;
    }
    
    // Hide Post Call Analysis for Retell users
    const filtered = clientUserNavigationItems.filter(
      (item) => item.id !== "post-call-analysis"
    );
    
    if (process.env.NODE_ENV === "development") {
      console.log("[useFilteredNavigation] Filtered items count:", filtered.length, "Total items:", clientUserNavigationItems.length);
    }
    
    return filtered;
  }, [selectedProvider, isLoading]);
}

