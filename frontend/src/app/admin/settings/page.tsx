"use client";

import { AdminLayout } from "@/components/layouts/AdminLayout";
import { AdminSettingsContent } from "@/components/ui/admin-settings-content";

export default function AdminSettingsPage() {
  return (
    <AdminLayout activeItem="settings">
      <AdminSettingsContent />
    </AdminLayout>
  );
}
