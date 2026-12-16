"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ROUTES } from "@/constants/config";
import { UnifiedSidebar } from "@/components/ui/unified-sidebar";
import { SettingsTabs } from "@/components/settings/SettingsTabs";
import { ProfileSettings } from "@/components/settings/ProfileSettings";
import { AICreditsSettings } from "@/components/settings/AICreditsSettings";
import { TeamMembersManagement } from "@/components/team/TeamMembersManagement";
import { useFilteredClientNavigation } from "@/hooks/useFilteredNavigation";

export default function ClientSettingsPage() {
  const { state } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("profile");
  const filteredNavigationItems = useFilteredClientNavigation();

  const tabs = [
    { id: "profile", label: "My Profile" },
    { id: "credits", label: "AI Credits" },
    { id: "team", label: "Team Members" },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case "profile":
        return <ProfileSettings />;
      case "credits":
        return <AICreditsSettings />;
      case "team":
        return <TeamMembersManagement />;
      default:
        return <ProfileSettings />;
    }
  };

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
    <div className="flex h-screen bg-gradient-to-br from-primary-50 via-white to-primary-50/30 ">
      <UnifiedSidebar
        navigationItems={filteredNavigationItems}
        activeItem="settings"
        basePath={ROUTES.CLIENT}
        userRole="Client User"
      />

      <div className="flex-1 overflow-auto p-4 border border-white/20">
        <div className="h-full overflow-hidden">
          <div className="p-8 h-full overflow-auto">
            <div className="space-y-6">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
              </div>

              <SettingsTabs
                tabs={tabs}
                activeTab={activeTab}
                onTabChange={setActiveTab}
              />

              <div className="mt-8">{renderContent()}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
