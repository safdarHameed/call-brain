"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChart3, RefreshCw, AlertCircle, TrendingUp } from "lucide-react";
import { useClientAnalytics } from "@/hooks/api/useAnalytics";
import { MetricCards } from "./MetricCards";
import { AnalyticsChart } from "./AnalyticsChart";
import { RetellAnalyticsChart } from "./RetellAnalyticsChart";
import { DateRangeSelector, DateRange } from "./DateRangeSelector";
import { calculateMetrics } from "@/utils/analyticsUtils";
import { subDays, startOfDay, endOfDay } from "date-fns";

interface AnalyticsDashboardProps {
  className?: string;
}

function LoadingState() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-48 bg-gray-200 rounded animate-pulse"></div>
          <div className="h-4 w-64 bg-gray-100 rounded animate-pulse"></div>
        </div>
        <div className="h-10 w-40 bg-gray-200 rounded animate-pulse"></div>
      </div>

      {/* Metrics cards skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-3">
              <div className="h-4 w-24 bg-gray-200 rounded animate-pulse"></div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="h-8 w-16 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-3 w-20 bg-gray-100 rounded animate-pulse"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Chart skeleton */}
      <Card>
        <CardHeader>
          <div className="h-6 w-40 bg-gray-200 rounded animate-pulse"></div>
        </CardHeader>
        <CardContent>
          <div className="h-64 bg-gray-100 rounded animate-pulse"></div>
        </CardContent>
      </Card>
    </div>
  );
}

function ErrorState({
  error,
  onRetry,
}: {
  error: string;
  onRetry: () => void;
}) {
  return (
    <Card className="border-red-200 bg-red-50">
      <CardContent className="flex items-center justify-center py-12">
        <div className="text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <div>
            <h3 className="text-lg font-semibold text-red-900">
              Failed to Load Analytics
            </h3>
            <p className="text-sm text-red-700 mt-1">{error}</p>
          </div>
          <Button
            onClick={onRetry}
            variant="outline"
            className="border-red-300 text-red-700 hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState() {
  return (
    <Card className="border-primary-200 bg-primary-50">
      <CardContent className="flex items-center justify-center py-12">
        <div className="text-center space-y-4">
          <BarChart3 className="h-12 w-12 text-primary-400 mx-auto" />
          <div>
            <h3 className="text-lg font-semibold text-primary-900">
              No Analytics Data
            </h3>
            <p className="text-sm text-primary-700 mt-1">
              No calls found for the selected time period. Try expanding your
              date range or check if you have active agents.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function AnalyticsDashboard({ className }: AnalyticsDashboardProps) {
  // Initialize with last month (including today)
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const today = new Date();
    const end = endOfDay(today); // Today at 23:59:59
    const start = startOfDay(subDays(today, 29)); // 30 days ago (including today)

    return { start, end, label: "Last Month" };
  });

  const [refreshKey, setRefreshKey] = useState(0);

  // Convert date range to analytics parameters
  const analyticsParams = {
    start: dateRange.start.toISOString(),
    end: dateRange.end.toISOString(),
    step: "day",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    refreshKey, 
  };

  const {
    data: analyticsResponse,
    isLoading,
    error,
    refetch,
  } = useClientAnalytics(analyticsParams, {
    enabled: true,
  });

  // Get provider from analytics response (works for both agency and client users)
  const selectedProvider = analyticsResponse?.data?.provider || "vapi";

  // Refetch data when date range changes
  // useEffect(() => {
  //   refetch();
  // }, [dateRange.start, dateRange.end, refetch]);

  // const handleRefresh = () => {
  //   setRefreshKey((prev) => prev + 1);
  //   refetch();
  // };
const handleRefresh = () => {
  setRefreshKey((prev) => prev + 1);
};
  const handleDateRangeChange = (newRange: DateRange) => {
    setDateRange(newRange);
  };

  // Process data
  const analytics = analyticsResponse?.data?.analytics || [];
  const hasData =
    analytics.length > 0 && analytics.some((query) => query.result.length > 0);

  const metrics = hasData
    ? calculateMetrics(analytics)
    : {
        totalCalls: 0,
        avgDuration: 0,
        successRate: 0,
        totalDuration: 0,
        callsByType: {},
        failureReasons: {},
      };

  // Loading state
  if (isLoading) {
    return (
      <div className={className}>
        <LoadingState />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={className}>
        <ErrorState
          error={
            error instanceof Error
              ? error.message
              : "An unexpected error occurred"
          }
          onRetry={handleRefresh}
        />
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <TrendingUp className="h-6 w-6 text-primary-600" />
              Analytics
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Track your agent performance and call metrics over time
            </p>
          </div>

          <div className="flex items-center gap-3">
            <DateRangeSelector
              value={dateRange}
              onChange={handleDateRangeChange}
              disabled={isLoading}
            />

            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        </div>

        {/* Data Summary */}
        {analyticsResponse?.data && (
          <div className="bg-primary-50 rounded-lg p-4 border border-primary-200">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-4">
                <span className="text-primary-700">
                  <strong>{analyticsResponse.data.totalAgents}</strong> agents
                  tracked
                </span>
              </div>
              <span className="text-primary-600">{dateRange.label}</span>
            </div>
          </div>
        )}

        {/* Content */}
        {!hasData ? (
          <EmptyState />
        ) : (
          <>
            {/* Metrics Cards */}
            <MetricCards metrics={metrics} isLoading={false} />

            {/* Analytics Chart - Provider Specific */}
            {selectedProvider === "retell" ? (
              <RetellAnalyticsChart
                analytics={analytics}
                isLoading={false}
                dateRange={dateRange}
              />
            ) : (
              <AnalyticsChart
                analytics={analytics}
                isLoading={false}
                dateRange={dateRange}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
