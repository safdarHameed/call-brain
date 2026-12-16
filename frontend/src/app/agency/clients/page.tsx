"use client";

import { AgencyLayout } from "@/components/layouts/AgencyLayout";
import { AgencyDashboardContent } from "@/components/ui/agency-dashboard-content";

export default function AgencyClientsPage() {
  return (
    <AgencyLayout activeItem="clients">
      <AgencyDashboardContent activeSection="clients" />
    </AgencyLayout>
  );
}
