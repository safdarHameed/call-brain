"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChart3, Phone, Clock, Activity } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { AnalyticsQuery } from "@/types/analytics";
import {
  processChartData,
  convertToRechartsData,
  getChartColor,
} from "@/utils/chartUtils";

interface AnalyticsChartProps {
  analytics: AnalyticsQuery[];
  isLoading?: boolean;
  dateRange?: { start: Date; end: Date };
}

type ChartMetric = "calls" | "duration" | "success";

interface ChartTabProps {
  metric: ChartMetric;
  activeMetric: ChartMetric;
  onClick: (metric: ChartMetric) => void;
  icon: React.ReactNode;
  label: string;
}

function ChartTab({
  metric,
  activeMetric,
  onClick,
  icon,
  label,
}: ChartTabProps) {
  const isActive = activeMetric === metric;

  return (
    <Button
      variant={isActive ? "default" : "outline"}
      size="sm"
      onClick={() => onClick(metric)}
      className="flex items-center gap-2"
    >
      {icon}
      {label}
    </Button>
  );
}

function LoadingChart() {
  return (
    <div className="h-64 flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-sm text-gray-500">Loading chart data...</p>
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="h-64 flex items-center justify-center text-gray-500">
      <div className="text-center">
        <BarChart3 className="h-12 w-12 mx-auto mb-2 text-gray-300" />
        <p className="text-sm">No data available</p>
        <p className="text-xs text-gray-400 mt-1">
          Try selecting a different date range
        </p>
      </div>
    </div>
  );
}

// Custom tooltip component
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
        <p className="font-medium text-gray-900">{label}</p>
        {payload.map((entry: any, index: number) => (
          <p key={index} style={{ color: entry.color }} className="text-sm">
            {entry.name}: {entry.value}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export function AnalyticsChart({
  analytics,
  isLoading,
  dateRange,
}: AnalyticsChartProps) {
  const [activeMetric, setActiveMetric] = useState<ChartMetric>("calls");

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Analytics Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <LoadingChart />
        </CardContent>
      </Card>
    );
  }

  const chartData = processChartData(analytics);
  const rechartsData = convertToRechartsData(
    chartData,
    dateRange?.start,
    dateRange?.end
  );

  if (!rechartsData || rechartsData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Analytics Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyChart />
        </CardContent>
      </Card>
    );
  }

  const getChartTitle = (): string => {
    switch (activeMetric) {
      case "calls":
        return "Total Calls Over Time";
      case "duration":
        return "Average Duration Trends";
      case "success":
        return "Success Rate Trends";
      default:
        return "Analytics Overview";
    }
  };

  const getDataKey = (): string => {
    switch (activeMetric) {
      case "calls":
        return "calls";
      case "duration":
        return "duration";
      case "success":
        return "successRate";
      default:
        return "calls";
    }
  };

  const getColor = (): string => {
    return getChartColor(activeMetric);
  };

  const getYAxisLabel = (): string => {
    switch (activeMetric) {
      case "calls":
        return "Number of Calls";
      case "duration":
        return "Duration (minutes)";
      case "success":
        return "Success Rate (%)";
      default:
        return "";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          {getChartTitle()}
        </CardTitle>

        <div className="flex gap-2 flex-wrap">
          <ChartTab
            metric="calls"
            activeMetric={activeMetric}
            onClick={setActiveMetric}
            icon={<Phone className="h-4 w-4" />}
            label="Calls"
          />
          <ChartTab
            metric="duration"
            activeMetric={activeMetric}
            onClick={setActiveMetric}
            icon={<Clock className="h-4 w-4" />}
            label="Duration"
          />
          <ChartTab
            metric="success"
            activeMetric={activeMetric}
            onClick={setActiveMetric}
            icon={<Activity className="h-4 w-4" />}
            label="Success Rate"
          />
        </div>
      </CardHeader>

      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rechartsData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="date"
                stroke="#666"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={30}
              />
              <YAxis
                stroke="#666"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                label={{
                  value: getYAxisLabel(),
                  angle: -90,
                  position: "insideLeft",
                  style: { textAnchor: "middle", fontSize: 12 },
                }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey={getDataKey()}
                stroke={getColor()}
                strokeWidth={3}
                dot={false}
                activeDot={{ r: 6, stroke: getColor(), strokeWidth: 2 }}
                connectNulls={true}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
