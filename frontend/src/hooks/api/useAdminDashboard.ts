import { useCallback, useState } from "react";
import { getDashboardStats, getPlanDistribution } from "@/services/api/admin";

interface DashboardStats {
  totalUsers: number;
  totalAgencies: number;
  totalClients: number;
  activeSubscriptions: number;
  totalPlans: number;
  breakdown: {
    activeAgencySubscriptions: number;
    trialingAgencySubscriptions: number;
    pastDueAgencySubscriptions: number;
    totalAgencyPlans: number;
  };
  growth?: {
    totalUsers: {
      percentage: number;
      count: number;
    };
    totalAgencies: {
      percentage: number;
      count: number;
    };
    activeSubscriptions: {
      percentage: number;
      count: number;
    };
    totalPlans: {
      percentage: number;
      count: number;
    };
  };
}

interface PlanDistribution {
  planId: string;
  planName: string;
  type: string;
  monthlyPrice: number;
  activeSubscribers: number;
  trialSubscribers: number;
  pastDueSubscribers: number;
  totalSubscribers: number;
  monthlyRevenue: number;
  createdAt: string;
}

interface PlanDistributionData {
  plans: PlanDistribution[];
  summary: {
    totalRevenue: number;
    totalActiveSubscribers: number;
    totalSubscribers: number;
    totalPlans: number;
  };
}

export function useAdminDashboard(): {
  stats: DashboardStats | null;
  planDistribution: PlanDistributionData | null;
  loading: boolean;
  statsLoading: boolean;
  planLoading: boolean;
  error: string | null;
  fetchDashboardStats: () => Promise<void | unknown>;
  fetchPlanDistribution: () => Promise<void | unknown>;
} {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [planDistribution, setPlanDistribution] =
    useState<PlanDistributionData | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch dashboard statistics
  const fetchDashboardStats = useCallback(async () => {
    setStatsLoading(true);
    setError(null);
    try {
      const res = await getDashboardStats();
      // Handle nested response structure
      const stats = res.data?.data || null;
      setStats(stats);
      return res;
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to fetch dashboard stats");
    } finally {
      setStatsLoading(false);
    }
  }, []);

  // Fetch plan distribution
  const fetchPlanDistribution = useCallback(async () => {
    setPlanLoading(true);
    setError(null);
    try {
      const res = await getPlanDistribution();
      // Handle nested response structure
      const planData = res.data?.data || null;
      setPlanDistribution(planData);
      return res;
    } catch (err: any) {
      setError(
        err?.response?.data?.error || "Failed to fetch plan distribution"
      );
    } finally {
      setPlanLoading(false);
    }
  }, []);

  return {
    stats,
    planDistribution,
    loading: statsLoading || planLoading,
    statsLoading,
    planLoading,
    error,
    fetchDashboardStats,
    fetchPlanDistribution,
  };
}
