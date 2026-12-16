"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Phone, Clock, Activity, TrendingUp } from "lucide-react";
import { AnalyticsMetrics } from "@/types/analytics";
import {
  formatNumber,
  formatDuration,
  formatPercentage,
} from "@/utils/analyticsUtils";

interface MetricCardsProps {
  metrics: AnalyticsMetrics;
  isLoading?: boolean;
}

interface MetricCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
}

function MetricCard({
  title,
  value,
  icon,
  change,
  changeType = "neutral",
}: MetricCardProps) {
  const changeColor =
    changeType === "positive"
      ? "text-green-600"
      : changeType === "negative"
      ? "text-red-600"
      : "text-gray-500";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="text-primary-500">{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {change && <p className={`text-xs ${changeColor} mt-1`}>{change}</p>}
      </CardContent>
    </Card>
  );
}

function LoadingCard() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="h-4 bg-gray-200 rounded animate-pulse w-20"></div>
        <div className="h-4 w-4 bg-gray-200 rounded animate-pulse"></div>
      </CardHeader>
      <CardContent>
        <div className="h-8 bg-gray-200 rounded animate-pulse w-16 mb-2"></div>
        <div className="h-3 bg-gray-200 rounded animate-pulse w-24"></div>
      </CardContent>
    </Card>
  );
}

export function MetricCards({ metrics, isLoading }: MetricCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <LoadingCard />
        <LoadingCard />
        <LoadingCard />
        <LoadingCard />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <MetricCard
        title="Number of Calls"
        value={formatNumber(metrics.totalCalls)}
        icon={<Phone className="h-4 w-4" />}
        change={`${metrics.totalCalls} total calls`}
        changeType="neutral"
      />

      <MetricCard
        title="Avg Duration"
        value={formatDuration(metrics.avgDuration)}
        icon={<Clock className="h-4 w-4" />}
        change={`${formatDuration(metrics.totalDuration)} total`}
        changeType="neutral"
      />

      <MetricCard
        title="Call Success"
        value={formatPercentage(metrics.successRate)}
        icon={<Activity className="h-4 w-4" />}
        change={`Success rate`}
        changeType={
          metrics.successRate >= 80
            ? "positive"
            : metrics.successRate >= 60
            ? "neutral"
            : "negative"
        }
      />

      <MetricCard
        title="Total Duration"
        value={formatDuration(metrics.totalDuration)}
        icon={<TrendingUp className="h-4 w-4" />}
        change={`Across all calls`}
        changeType="neutral"
      />
    </div>
  );
}
