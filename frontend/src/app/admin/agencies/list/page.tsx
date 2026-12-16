"use client";

import { AdminLayout } from "@/components/layouts/AdminLayout";
import { AdminAgenciesListContent } from "@/components/ui/admin-agencies-list-content";
// Agnecies list
export default function AdminAgenciesListPage() {
  return (
    <AdminLayout activeItem="agencies">
      <AdminAgenciesListContent />
    </AdminLayout>
  );
}
