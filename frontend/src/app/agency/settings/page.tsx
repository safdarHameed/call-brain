"use client";

import { useEffect, useState } from "react";
import { AgencyLayout } from "@/components/layouts/AgencyLayout";
import { SettingsTabs } from "@/components/settings/SettingsTabs";
import { WhitelabelSettings } from "@/components/settings/WhitelabelSettings";
import { EmailSettings } from "@/components/settings/EmailSettings";
import { ProfileSettings } from "@/components/settings/ProfileSettings";
import { TeamMembersManagement } from "@/components/team/TeamMembersManagement";
import { useRouter, useSearchParams } from "next/navigation";

export default function AgencySettingsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState("whitelabel");

  useEffect(() => {
    const validTabs = ["whitelabel", "email", "profile", "team"];

    if (tabParam && validTabs.includes(tabParam)) {
      setActiveTab(tabParam);

      // ✅ Remove ?tab=... from URL without reload
      const newUrl = window.location.pathname;
      router.replace(newUrl, { scroll: false });
    } else if (tabParam) {
      // ❌ If invalid tab, just remove the query param
      const newUrl = window.location.pathname;
      router.replace(newUrl, { scroll: false });
    }
  }, [tabParam, router]);

  const tabs = [
    { id: "whitelabel", label: "Whitelabel" },
    { id: "email", label: "Email" },
    { id: "profile", label: "My Profile" },
    { id: "team", label: "Team Members" },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case "whitelabel":
        return <WhitelabelSettings />;
      case "email":
        return <EmailSettings />;
      case "profile":
        return <ProfileSettings />;
      case "team":
        return <TeamMembersManagement />;
      default:
        return <WhitelabelSettings />;
    }
  };

  return (
    <AgencyLayout activeItem="settings">
      <div className="flex-1 overflow-auto p-4">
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
    </AgencyLayout>
  );
}
