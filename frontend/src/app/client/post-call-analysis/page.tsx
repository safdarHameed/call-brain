"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ROUTES } from "@/constants/config";
import { UnifiedSidebar } from "@/components/ui/unified-sidebar";
import { DashboardContent } from "@/components/ui/dashboard-content";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { useFilteredClientNavigation } from "@/hooks/useFilteredNavigation";

export default function ClientPostCallAnalysisPage() {
  const { state } = useAuth();
  const router = useRouter();
  const { data: clientSettingsData } = useClientSettings();
  const selectedProvider = clientSettingsData?.data?.agency?.selectedProvider;
  const filteredNavigationItems = useFilteredClientNavigation();

  useEffect(() => {
    if (!state.loading && !state.isAuthenticated) {
      router.push(ROUTES.LOGIN);
    } else if (state.user && state.user.role !== "client") {
      switch (state.user.role) {
        case "admin":
          router.push(ROUTES.ADMIN);
          break;
        case "agency":
          router.push(ROUTES.AGENCY);
          break;
        default:
          router.push(ROUTES.LOGIN);
      }
    } else if (state.user && state.user.role === "client" && selectedProvider && selectedProvider !== "vapi") {
      // Redirect Retell users away from this page
      router.push(ROUTES.CLIENT + "/agents");
    }
  }, [state, router, selectedProvider]);

  if (state.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-primary-50/30">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-lg text-gray-600">Loading...</span>
        </div>
      </div>
    );
  }

  if (!state.isAuthenticated || state.user?.role !== "client") {
    return null;
  }

  // Don't show page for Retell users
  if (selectedProvider && selectedProvider !== "vapi") {
    return null;
  }

  return (
    <div className="flex h-screen bg-gradient-to-br from-primary-50 via-white to-primary-50/30">
      <UnifiedSidebar
        navigationItems={filteredNavigationItems}
        activeItem="post-call-analysis"
        basePath={ROUTES.CLIENT}
        userRole="Client User"
      />
      <DashboardContent activeSection="post-call-analysis" />
    </div>
  );
}

