"use client";

import { useAdminUsers } from "@/hooks/api/useAdminUsers";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Search, Filter, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { User } from "@/types/admin";

export function AdminUsersListContent() {
  const { users, loading, error, fetchUsers } = useAdminUsers();

  const [selectedRole, setSelectedRole] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const usersPerPage = 10;

  useEffect(() => {
    fetchUsers(selectedRole);
  }, [fetchUsers, selectedRole]);

  const handleRoleFilter = (role: string) => {
    setSelectedRole(role);
    setCurrentPage(1);
  };

  // Filter users based on search query
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter((user) => {
    if (!normalizedQuery) return true;
    const email = (user.email || "").toLowerCase();
    const usernameSource =
      user.username ?? (user.email ? user.email.split("@")[0] : "");
    const username = usernameSource.toLowerCase();

    return email.includes(normalizedQuery) || username.includes(normalizedQuery);
  });

  // Pagination
  const totalPages = Math.ceil(filteredUsers.length / usersPerPage);
  const startIndex = (currentPage - 1) * usersPerPage;
  const endIndex = startIndex + usersPerPage;
  const currentUsers = filteredUsers.slice(startIndex, endIndex);

  const getInitials = (email: string) => {
    return email.charAt(0).toUpperCase();
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "admin":
        return "bg-red-100 text-red-800 hover:bg-red-100";
      case "agency":
        return "bg-blue-100 text-blue-800 hover:bg-blue-100";
      case "client":
        return "bg-green-100 text-green-800 hover:bg-green-100";
      default:
        return "bg-gray-100 text-gray-800 hover:bg-gray-100";
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "admin":
        return "Admin";
      case "agency":
        return "Agency";
      case "client":
        return "Client";
      default:
        return role;
    }
  };

  const appliedFilters = [
    selectedRole && {
      label: `Role: ${getRoleLabel(selectedRole)}`,
      onClear: () => handleRoleFilter(""),
    },
  ].filter(Boolean) as { label: string; onClear: () => void }[];

  // Shimmer loading component
  const ShimmerRow = () => (
    <tr className="animate-pulse">
      <td className="py-4 px-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
          <div>
            <div className="h-4 bg-gray-200 rounded w-32 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-48"></div>
          </div>
        </div>
      </td>
      <td className="py-4 px-6">
        <div className="flex items-center gap-2">
          <div className="h-6 bg-gray-200 rounded-full w-16"></div>
          <div className="h-6 bg-gray-200 rounded-full w-20"></div>
        </div>
      </td>
      <td className="py-4 px-6">
        <div className="h-4 bg-gray-200 rounded w-20"></div>
      </td>
      <td className="py-4 px-6">
        <div className="h-4 bg-gray-200 rounded w-24"></div>
      </td>
    </tr>
  );

  return (
    <div className="p-8 h-full overflow-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          User management
        </h1>
        <p className="text-gray-600">
          Manage your team members and their account permissions here.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 w-80"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Filter className="w-4 h-4" />
              Filters
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => handleRoleFilter("")}>
              All users
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleRoleFilter("admin")}>
              Admin
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleRoleFilter("agency")}>
              Agency
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleRoleFilter("client")}>
              Client
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {appliedFilters.map((filter) => (
          <Badge
            key={filter.label}
            className="flex items-center gap-1 bg-gray-100 text-gray-800 hover:bg-gray-100"
          >
            {filter.label}
            <button
              type="button"
              onClick={filter.onClear}
              className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-gray-200"
              aria-label={`Clear ${filter.label}`}
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
      </div>

      {/* User count */}
      <div className="mb-6">
        <p className="text-sm text-gray-600">
          All users{" "}
          <span className="ml-1 px-2 py-1 bg-gray-100 rounded text-xs">
            {loading ? "..." : filteredUsers.length}
          </span>
        </p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User name
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Access
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Last active
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date added
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                // Shimmer loading rows
                Array.from({ length: 5 }).map((_, index) => (
                  <ShimmerRow key={index} />
                ))
              ) : currentUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-12">
                    <p className="text-gray-500">No users found.</p>
                  </td>
                </tr>
              ) : (
                currentUsers.map((user: User) => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                          <span className="text-sm font-medium text-gray-700">
                            {getInitials(user.email)}
                          </span>
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">
                            {user.username || user.email.split("@")[0]}
                          </div>
                          <div className="text-sm text-gray-500">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <Badge className={getRoleBadgeColor(user.role)}>
                          {user.role === "admin"
                            ? "Admin"
                            : user.role === "agency"
                            ? "Data Export"
                            : "Data Import"}
                        </Badge>
                        {user.role === "agency" && (
                          <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100">
                            Data Import
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-gray-900">Never</span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-gray-900">
                        {new Date(user.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <div className="flex items-center gap-2">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <Button
                key={page}
                variant={currentPage === page ? "default" : "outline"}
                size="sm"
                onClick={() => setCurrentPage(page)}
                className="w-8 h-8 p-0"
              >
                {page}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentPage(Math.min(totalPages, currentPage + 1))
              }
              disabled={currentPage === totalPages}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600 text-sm">{error}</p>
        </div>
      )}
    </div>
  );
}
