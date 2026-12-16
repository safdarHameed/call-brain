"use client";

import { UnifiedSidebar } from "@/components/ui/unified-sidebar";
import { clientNavigationItems } from "@/constants/navigation";
import { AnalystDashboard } from "@/components/ui/analyst-dashboard";

export default function AnalystDemoPage() {
  return (
    <div className="flex h-screen bg-gray-50">
      <UnifiedSidebar
        navigationItems={clientNavigationItems}
        activeItem="dashboard"
        basePath="/analyst-demo"
        userRole="Analyst"
        userName="Zoe Kalinenko"
      />
      <AnalystDashboard title="Market Analysis" />
    </div>
  );
}
