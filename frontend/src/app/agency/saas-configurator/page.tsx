"use client";

import { AgencyLayout } from "@/components/layouts/AgencyLayout";
import { AgencySaaSConfiguratorContent } from "@/components/ui/agency-saas-configurator-content";

export default function AgencySaaSConfiguratorPage() {
  return (
    <AgencyLayout activeItem="saas-configurator">
      <AgencySaaSConfiguratorContent />
    </AgencyLayout>
  );
} 