"use client";

import { AdminLayout } from "@/components/layouts/AdminLayout";
import { AdminDashboardContent } from "@/components/ui/admin-dashboard-content";

export default function AdminDashboardPage() {
  return (
    <AdminLayout activeItem="dashboard">
      <AdminDashboardContent activeSection="dashboard" />
    </AdminLayout>
  );
}
