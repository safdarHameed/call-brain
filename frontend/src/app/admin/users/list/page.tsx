"use client";

import { AdminLayout } from "@/components/layouts/AdminLayout";
import { AdminUsersListContent } from "@/components/ui/admin-users-list-content";

export default function AdminUsersListPage() {
  return (
    <AdminLayout activeItem="users">
      <AdminUsersListContent />
    </AdminLayout>
  );
}
