"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Building2,
  Activity,
  Database,
  ArrowRight,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { useAdminUsers } from "@/hooks/api/useAdminUsers";
import { useAdminDashboard } from "@/hooks/api/useAdminDashboard";
import { useEffect, useState } from "react";

interface GrowthStat {
  percentage: number;
  count: number;
}

interface StatsCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  change?: GrowthStat;
}

interface User {
  id: string;
  email: string;
  role: "admin" | "agency" | "client";
  isActive: boolean;
  isEmailVerified?: boolean;
  companyName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
  createdAt?: string;
}

interface PreviewTableProps {
  users?: User[];
}

interface AdminDashboardContentProps {
  activeSection: string;
}

export function AdminDashboardContent({
  activeSection,
}: AdminDashboardContentProps) {
  const renderContent = () => {
    switch (activeSection) {
      case "dashboard":
        return <AdminDashboardOverview />;
      default:
        return <AdminDashboardOverview />;
    }
  };

  return (
    <div className="h-full overflow-auto">
      <div className="p-8">{renderContent()}</div>
    </div>
  );
}

function AdminDashboardOverview() {
  const { users, loading: usersLoading, fetchUsers } = useAdminUsers();
  const {
    stats: dashboardStats,
    planDistribution,
    loading: dashboardLoading,
    statsLoading,
    planLoading,
    fetchDashboardStats,
    fetchPlanDistribution,
  } = useAdminDashboard();

  useEffect(() => {
    const loadData = async () => {
      await Promise.all([
        fetchUsers(),
        fetchDashboardStats(),
        fetchPlanDistribution(),
      ]);
    };
    loadData();
  }, [fetchUsers, fetchDashboardStats, fetchPlanDistribution]);

  const loading = usersLoading || statsLoading || planLoading || dashboardLoading;

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-8 bg-gray-200 rounded w-1/2"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Black Gradient Header with Banner */}
      <div className="relative bg-gradient-to-r from-gray-900 via-black to-gray-800 text-white p-8 overflow-hidden rounded-sm">
        {/* Banner Background Image */}
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: "url('/banner.jpg')",
            backgroundSize: "cover",
            backgroundPosition: "center right",
            backgroundRepeat: "no-repeat",
          }}
        ></div>

        {/* Gradient Overlay to maintain readability */}
        <div className="absolute inset-0 bg-gradient-to-r from-gray-900/90 via-black/60 to-gray-800/40"></div>

        <div className="relative z-10">
          <h1 className="text-4xl font-bold mb-4">Welcome to VOICE ADMIN</h1>
          <p className="text-gray-300 text-lg">
            Manage your platform with ease
          </p>
        </div>

        {/* Decorative elements */}
        <div className="absolute right-0 top-0 w-64 h-full opacity-10 z-0">
          <div className="absolute right-8 top-8 w-32 h-32 bg-white/10 rounded-full"></div>
          <div className="absolute right-16 top-20 w-16 h-16 bg-white/20 rounded-full"></div>
          <div className="absolute right-4 bottom-8 w-24 h-24 bg-white/15 rounded-full"></div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatsCard
          title="Total Users"
          value={dashboardStats?.totalUsers || 0}
          icon={<Users className="h-6 w-6 text-blue-600" />}
          change={dashboardStats?.growth?.totalUsers}
        />
        <StatsCard
          title="Active Agencies"
          value={dashboardStats?.totalAgencies || 0}
          icon={<Building2 className="h-6 w-6 text-green-600" />}
          change={dashboardStats?.growth?.totalAgencies}
        />
        <StatsCard
          title="Agency Subscriptions"
          value={dashboardStats?.activeSubscriptions || 0}
          icon={<Database className="h-6 w-6 text-purple-600" />}
          change={dashboardStats?.growth?.activeSubscriptions}
        />
        <StatsCard
          title="Available Plans"
          value={dashboardStats?.totalPlans || 0}
          icon={<Activity className="h-6 w-6 text-orange-600" />}
          change={dashboardStats?.growth?.totalPlans}
        />
      </div>

      {/* Preview Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AgenciesPreviewTable users={users} />
        <UsersPreviewTable users={users} />
      </div>

      {/* Plan Distribution - Full Width */}
      <div className="w-full">
        <PlanDistributionTable
          planDistribution={planDistribution}
          loading={loading}
        />
      </div>
    </div>
  );
}

function StatsCard({ title, value, icon, change }: StatsCardProps) {
  const hasChange = change && (change.percentage !== 0 || change.count !== 0);
  const trendPositive = (change?.percentage || 0) >= 0;
  const trendColor = trendPositive ? "text-green-600" : "text-red-600";
  const changeLabel = hasChange
    ? `${trendPositive ? "+" : ""}${change?.percentage ?? 0}%`
    : "0%";

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">{title}</p>
            <p className="text-3xl font-bold text-gray-900">{value}</p>
          </div>
          <div className="text-gray-400">{icon}</div>
        </div>
        <div className="mt-4">
          <span className={`text-sm font-medium ${trendColor}`}>
            {changeLabel}
          </span>
          <span className="text-sm text-gray-500 ml-1">
            vs last 30 days
            {hasChange && change?.count !== undefined
              ? ` (${trendPositive ? "+" : ""}${change.count})`
              : ""}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

const orderByCreatedAtDesc = (items: User[] = []) =>
  [...items].sort((a, b) => {
    const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bDate - aDate;
  });

function AgenciesPreviewTable({ users }: PreviewTableProps) {
  const agencies = orderByCreatedAtDesc(
    users?.filter((user: User) => user.role === "agency") || []
  ).slice(0, 5);

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center">
            <Building2 className="h-5 w-5 mr-2 text-gray-500" />
            Recent Agencies
          </h3>
          <span className="text-sm text-gray-500">
            {agencies.length} showing
          </span>
        </div>

        <div className="space-y-3">
          {agencies.map((agency: User) => (
            <div
              key={agency.id}
              className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
            >
              <div className="flex-1">
                <p className="font-medium text-sm">
                  {agency.companyName ||
                    agency.displayName ||
                    [agency.firstName, agency.lastName]
                      .filter(Boolean)
                      .join(" ") ||
                    agency.email}
                </p>
                <p className="text-xs text-gray-500">{agency.email}</p>
              </div>
              <div className="flex items-center space-x-2">
                <Badge variant={agency.isActive ? "default" : "secondary"}>
                  {agency.isActive ? "Active" : "Inactive"}
                </Badge>
                {agency.isEmailVerified ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-yellow-500" />
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-4 border-t">
          <Button
            variant="ghost"
            className="w-full justify-between"
            onClick={() => (window.location.href = "/admin/agencies/list")}
          >
            See All Agencies
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function UsersPreviewTable({ users }: PreviewTableProps) {
  const recentUsers = orderByCreatedAtDesc(users || []).slice(0, 5);

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center">
            <Users className="h-5 w-5 mr-2 text-gray-500" />
            Recent Users
          </h3>
          <span className="text-sm text-gray-500">
            {recentUsers.length} showing
          </span>
        </div>

        <div className="space-y-3">
          {recentUsers.map((user: User) => (
            <div
              key={user.id}
              className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
            >
              <div className="flex-1">
                <p className="font-medium text-sm">
                  {user.displayName ||
                    [user.firstName, user.lastName]
                      .filter(Boolean)
                      .join(" ") ||
                    user.email}
                </p>
                <p className="text-xs text-gray-500">{user.email}</p>
              </div>
              <div className="flex items-center space-x-2">
                <Badge
                  variant={
                    user.role === "admin"
                      ? "destructive"
                      : user.role === "agency"
                      ? "default"
                      : "secondary"
                  }
                >
                  {user.role}
                </Badge>
                <Badge variant={user.isActive ? "default" : "secondary"}>
                  {user.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-4 border-t">
          <Button
            variant="ghost"
            className="w-full justify-between"
            onClick={() => (window.location.href = "/admin/users/list")}
          >
            See All Users
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface PlanDistributionTableProps {
  planDistribution: any;
  loading: boolean;
}

function PlanDistributionTable({
  planDistribution,
  loading,
}: PlanDistributionTableProps) {
  if (loading || !planDistribution) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold flex items-center">
              <Database className="h-5 w-5 mr-2 text-gray-500" />
              Plan Distribution
            </h3>
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-12 bg-gray-200 rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const plans = planDistribution.plans || [];

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center">
            <Database className="h-5 w-5 mr-2 text-gray-500" />
            Plan Distribution
          </h3>
          <span className="text-sm text-gray-500">
            {plans.length} plans active
          </span>
        </div>

        {plans.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No agency plans found. Create some plans to see distribution.
          </div>
        ) : (
          <div className="space-y-3">
            {plans.map((plan: any) => (
              <div
                key={plan.planId}
                className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
              >
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <p className="font-medium text-sm">{plan.planName}</p>
                    <Badge
                      variant={plan.type === "Agency" ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {plan.type}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500">
                    ${plan.monthlyPrice}/month • {plan.activeSubscribers} active
                    subscribers
                  </p>
                  {plan.trialSubscribers > 0 && (
                    <p className="text-xs text-blue-600">
                      {plan.trialSubscribers} on trial
                    </p>
                  )}
                  {plan.pastDueSubscribers > 0 && (
                    <p className="text-xs text-red-600">
                      {plan.pastDueSubscribers} past due
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-medium text-sm">
                    {plan.activeSubscribers}
                  </p>
                  <p className="text-xs text-gray-500">active subscribers</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 pt-4 border-t">
          <Button
            variant="ghost"
            className="w-full justify-between"
            onClick={() => (window.location.href = "/admin/plans")}
          >
            See All Plans
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
