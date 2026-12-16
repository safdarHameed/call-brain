"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { ROUTES } from "@/constants/config";
import { UnifiedSidebar } from "@/components/ui/unified-sidebar";
import { DashboardContent } from "@/components/ui/dashboard-content";
import { useFilteredClientNavigation } from "@/hooks/useFilteredNavigation";
export default function ClientDashboard() {
  const { state } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const filteredNavigationItems = useFilteredClientNavigation();

  // Determine active section from URL
  const getActiveSectionFromPath = () => {
    if (pathname === ROUTES.CLIENT) return "dashboard";
    if (pathname.includes("/agents")) return "agents";
    if (pathname.includes("/functions")) return "functions";
    if (pathname.includes("/files")) return "files";
    if (pathname.includes("/knowledgebase")) return "knowledgebase";
    if (pathname.includes("/phone-numbers")) return "phone-numbers";
    if (pathname.includes("/call-logs")) return "call-logs";
    if (pathname.includes("/settings")) return "settings";
    return "dashboard";
  };

  const activeSection = getActiveSectionFromPath();

  useEffect(() => {
    if (!state.loading && !state.isAuthenticated) {
      router.push(ROUTES.LOGIN);
    } else if (state.user && state.user.role !== "client") {
      // Redirect non-client users to their appropriate dashboard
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
    }
  }, [state, router]);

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
    return null; // Will redirect
  }

  return (
    <div className="flex h-screen bg-gradient-to-br from-primary-50 via-white to-primary-50/30">
      <UnifiedSidebar
        navigationItems={filteredNavigationItems}
        activeItem={activeSection}
        basePath={ROUTES.CLIENT}
        userRole="Client User"
      />
      <DashboardContent activeSection={activeSection} />
    </div>
  );
}
