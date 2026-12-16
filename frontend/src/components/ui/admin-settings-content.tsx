"use client";

import { useState, useEffect } from "react";
import { AdminStripeConnectCard } from "@/components/stripe/AdminStripeConnectCard";
import { AdminEmailSettings } from "@/components/admin/AdminEmailSettings";
import { AdminWebhookSettings } from "@/components/admin/AdminWebhookSettings";
import { SettingsTabs } from "@/components/settings/SettingsTabs";
import { useRouter, useSearchParams } from "next/navigation";

export function AdminSettingsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState("stripe");

  useEffect(() => {
    const validTabs = ["stripe", "email", "webhook"];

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
    { id: "stripe", label: "Payment Processing" },
    { id: "email", label: "Email" },
    { id: "webhook", label: "Webhook" },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case "stripe":
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Payment Processing
              </h2>
              <p className="text-gray-600 text-sm">
                Connect your admin Stripe account for payment processing and
                revenue management.
              </p>
            </div>
            <AdminStripeConnectCard />
          </div>
        );
      case "email":
        return (
          <div className="max-w-6xl">
            <AdminEmailSettings />
          </div>
        );
      case "webhook":
        return (
          <div className="max-w-6xl">
            <AdminWebhookSettings />
          </div>
        );
      default:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Payment Processing
              </h2>
              <p className="text-gray-600 text-sm">
                Connect your admin Stripe account for payment processing and
                revenue management.
              </p>
            </div>
            <AdminStripeConnectCard />
          </div>
        );
    }
  };

  return (
    <div className="h-full overflow-auto">
      <div className="p-8">
        <div className="space-y-8">
          {/* Header */}
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Platform Settings
            </h1>
            <p className="text-gray-600 mt-2">
              Manage platform-wide settings and integrations.
            </p>
          </div>

          {/* Tabs */}
          <SettingsTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />

          {/* Content */}
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
