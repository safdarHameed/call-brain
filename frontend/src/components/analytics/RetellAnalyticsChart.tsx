"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  Phone,
  Clock,
  Activity,
  TrendingUp,
  DollarSign,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { AnalyticsQuery } from "@/types/analytics";

interface RetellAnalyticsChartProps {
  analytics: AnalyticsQuery[];
  isLoading?: boolean;
  dateRange?: { start: Date; end: Date };
}

type ChartView = "overview" | "calls" | "duration" | "success" | "cost";

const COLORS = {
  primary: "#10b981", // Green
  secondary: "#3b82f6", // Blue
  accent: "#f59e0b", // Amber
  danger: "#ef4444", // Red
  success: "#22c55e", // Light green
  purple: "#8b5cf6",
};

function LoadingChart() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="space-y-4 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
        <p className="text-sm text-gray-500">Loading analytics...</p>
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center space-y-2">
        <BarChart3 className="h-12 w-12 text-gray-300 mx-auto" />
        <p className="text-sm text-gray-500">
          No data available for the selected period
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
        <p className="font-medium text-gray-900 mb-2">{label}</p>
        {payload.map((entry: any, index: number) => (
          <p key={index} style={{ color: entry.color }} className="text-sm">
            {entry.name}: <strong>{entry.value}</strong>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export function RetellAnalyticsChart({
  analytics,
  isLoading,
  dateRange,
}: RetellAnalyticsChartProps) {
  const [activeView, setActiveView] = useState<ChartView>("overview");

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Retell Analytics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <LoadingChart />
        </CardContent>
      </Card>
    );
  }

  // Process analytics data
  const processData = () => {
    if (!analytics || analytics.length === 0) return null;

    // Extract data from analytics queries
    const callsByAssistant =
      analytics.find((q) => q.name === "Number of Calls by Assistant")
        ?.result || [];

    const callsByType =
      analytics.find((q) => q.name === "Number of Calls by Type")?.result || [];

    const failedCalls =
      analytics.find((q) => q.name === "Number of Failed Calls")?.result || [];

    const successEval =
      analytics.find((q) => q.name === "Success Evaluation")?.result || [];

    const avgDuration =
      analytics.find((q) => q.name === "Average Call Duration by Assistant")
        ?.result || [];

    const totalMinutes =
      analytics.find((q) => q.name === "Total Minutes")?.result || [];

    return {
      callsByAssistant,
      callsByType,
      failedCalls,
      successEval,
      avgDuration,
      totalMinutes,
    };
  };

  const data = processData();

  if (!data || !analytics.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Retell Analytics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyChart />
        </CardContent>
      </Card>
    );
  }

  // Render charts based on active view
  const renderChart = () => {
    switch (activeView) {
      case "overview":
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Calls by Assistant - Bar Chart */}
            <div className="h-64">
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                Calls by Agent
              </h3>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.callsByAssistant}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey="assistantId"
                    fontSize={10}
                    tickFormatter={(value) => value.slice(0, 8) + "..."}
                  />
                  <YAxis fontSize={12} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="count"
                    fill={COLORS.primary}
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Success Rate - Pie Chart */}
            <div className="h-64">
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                Success Rate
              </h3>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.successEval}
                    dataKey="count"
                    nameKey="analysis.successEvaluation"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={(entry) =>
                      `${entry["analysis.successEvaluation"]}: ${entry.count}`
                    }
                  >
                    {data.successEval.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          entry["analysis.successEvaluation"] === "true"
                            ? COLORS.success
                            : COLORS.danger
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        );

      case "calls":
        return (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.callsByType}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="type" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Bar
                  dataKey="count"
                  fill={COLORS.primary}
                  radius={[8, 8, 0, 0]}
                  name="Calls"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case "duration":
        return (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.avgDuration}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="assistantId"
                  fontSize={10}
                  tickFormatter={(value) => value.slice(0, 8) + "..."}
                />
                <YAxis
                  fontSize={12}
                  label={{
                    value: "Minutes",
                    angle: -90,
                    position: "insideLeft",
                  }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="value"
                  fill={COLORS.secondary}
                  radius={[8, 8, 0, 0]}
                  name="Avg Duration"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case "success":
        return (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.successEval}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="analysis.successEvaluation" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="count"
                  fill={COLORS.success}
                  radius={[8, 8, 0, 0]}
                  name="Calls"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case "cost":
        return (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.totalMinutes}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="assistantId"
                  fontSize={10}
                  tickFormatter={(value) => value.slice(0, 8) + "..."}
                />
                <YAxis
                  fontSize={12}
                  label={{
                    value: "Total Minutes",
                    angle: -90,
                    position: "insideLeft",
                  }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="value"
                  fill={COLORS.accent}
                  radius={[8, 8, 0, 0]}
                  name="Total Minutes"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      default:
        return <EmptyChart />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-green-600" />
            Retell Analytics Dashboard
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant={activeView === "overview" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveView("overview")}
            >
              <Activity className="h-4 w-4 mr-1" />
              Overview
            </Button>
            <Button
              variant={activeView === "calls" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveView("calls")}
            >
              <Phone className="h-4 w-4 mr-1" />
              Calls
            </Button>
            <Button
              variant={activeView === "duration" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveView("duration")}
            >
              <Clock className="h-4 w-4 mr-1" />
              Duration
            </Button>
            <Button
              variant={activeView === "success" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveView("success")}
            >
              <BarChart3 className="h-4 w-4 mr-1" />
              Success
            </Button>
            <Button
              variant={activeView === "cost" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveView("cost")}
            >
              <DollarSign className="h-4 w-4 mr-1" />
              Usage
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>{renderChart()}</CardContent>
    </Card>
  );
}
