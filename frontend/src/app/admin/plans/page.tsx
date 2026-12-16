"use client";

import { AdminLayout } from "@/components/layouts/AdminLayout";
import { AdminPlansContent } from "@/components/ui/admin-plans-content";

export default function AdminPlansPage() {
  return (
    <AdminLayout activeItem="plans">
      <AdminPlansContent />
    </AdminLayout>
  );
}
