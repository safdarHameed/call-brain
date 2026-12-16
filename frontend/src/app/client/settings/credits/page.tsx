"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ROUTES } from "@/constants/config";
import { UnifiedSidebar } from "@/components/ui/unified-sidebar";
import { CreditBalanceCard } from "@/components/settings/CreditBalanceCard";
import { CreditPurchaseHistory } from "@/components/settings/CreditPurchaseHistory";
import { useFilteredClientNavigation } from "@/hooks/useFilteredNavigation";

export default function CreditsSettingsPage() {
  const { state } = useAuth();
  const router = useRouter();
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
    return null;
  }

  return (
    <div className="flex h-screen bg-gradient-to-br from-primary-50 via-white to-primary-50/30">
      <UnifiedSidebar
        navigationItems={filteredNavigationItems}
        activeItem="settings"
        basePath={ROUTES.CLIENT}
        userRole="Client User"
      />
      <div className="flex-1 overflow-auto">
        <div className="space-y-6 p-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Minutes</h1>
            <p className="text-gray-600 mt-2">
              Manage your minutes balance and purchase history
            </p>
          </div>

          <div className="grid gap-6">
            {/* Minutes Balance Section */}
            <CreditBalanceCard />

            {/* Purchase History Section */}
            <CreditPurchaseHistory />
          </div>
        </div>
      </div>
    </div>
  );
}
