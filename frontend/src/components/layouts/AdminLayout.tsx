"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ROUTES } from "@/constants/config";
import { UnifiedSidebar } from "@/components/ui/unified-sidebar";
import { adminNavigationItems } from "@/constants/navigation";

interface AdminLayoutProps {
  children: React.ReactNode;
  activeItem: string;
}

export function AdminLayout({ children, activeItem }: AdminLayoutProps) {
  const { state } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!state.loading && !state.isAuthenticated) {
      router.push(ROUTES.LOGIN);
    } else if (state.user && state.user.role !== "admin") {
      // Redirect non-admin users to their appropriate dashboard
      switch (state.user.role) {
        case "agency":
          router.push(ROUTES.AGENCY);
          break;
        case "client":
          router.push(ROUTES.CLIENT);
          break;
        default:
          router.push(ROUTES.LOGIN);
      }
    }
  }, [state, router]);

  if (state.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-primary-50">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-lg text-gray-600">Loading...</span>
        </div>
      </div>
    );
  }

  if (!state.isAuthenticated || state.user?.role !== "admin") {
    return null; // Will redirect
  }

  return (
    <div className="flex h-screen bg-primary-50">
      <UnifiedSidebar
        navigationItems={adminNavigationItems}
        activeItem={activeItem}
        basePath={ROUTES.ADMIN}
        userRole="Administrator"
      />
      <div className="flex flex-1 flex-col pb-2 lg:min-w-0 lg:pl-2 lg:pr-2 lg:pt-2 overflow-x-hidden">
        <div className="grow p-6 lg:rounded-lg lg:bg-white lg:p-10 lg:shadow-sm lg:ring-1 lg:ring-zinc-950/5">
          {children}
        </div>
      </div>
    </div>
  );
}
