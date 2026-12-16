"use client";

import { useClientUsage } from "@/hooks/api/useUsage";
import { Users, Phone, BookOpen, Code, FileText, Clock } from "lucide-react";

export function UsageWidget() {
  const { data: clientUsageData, isLoading: clientUsageLoading } =
    useClientUsage();
  const clientUsage = clientUsageData?.data;

  if (clientUsageLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="bg-white rounded-lg p-4 border border-gray-200 animate-pulse"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 bg-gray-200 rounded"></div>
                <div className="w-24 h-4 bg-gray-200 rounded"></div>
              </div>
              <div className="w-16 h-4 bg-gray-200 rounded"></div>
            </div>
            <div className="w-full h-2 bg-gray-200 rounded"></div>
          </div>
        ))}
      </div>
    );
  }

  if (!clientUsage || clientUsage.plan.name === "No Active Plan") {
    return null;
  }

  const usageCards = [
    {
      title: "Voice Agents",
      icon: Users,
      used: clientUsage.resources.voice_agents.used,
      limit: clientUsage.resources.voice_agents.limit,
      color: "text-blue-500",
    },
    {
      title: "Phone Numbers",
      icon: Phone,
      used: clientUsage.resources.phone_numbers.used,
      limit: clientUsage.resources.phone_numbers.limit,
      color: "text-green-500",
    },
    {
      title: "Knowledge Bases",
      icon: BookOpen,
      used: clientUsage.resources.knowledge_bases.used,
      limit: clientUsage.resources.knowledge_bases.limit,
      color: "text-purple-500",
    },
    {
      title: "Functions",
      icon: Code,
      used: clientUsage.resources.functions.used,
      limit: clientUsage.resources.functions.limit,
      color: "text-orange-500",
    },
    {
      title: "Files",
      icon: FileText,
      used: clientUsage.resources.files.used,
      limit: clientUsage.resources.files.limit,
      color: "text-indigo-500",
    },
    {
      title: "Monthly Minutes",
      icon: Clock,
      used: clientUsage.total.used,
      limit: clientUsage.total.limit,
      color: "text-red-500",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Resource Usage</h2>
        <span className="text-sm text-gray-500">
          Plan: {clientUsage.plan.name}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {usageCards.map((card) => {
          const percentage = Math.min((card.used / card.limit) * 100, 100);
          const isNearLimit = percentage >= 80;
          const isAtLimit = percentage >= 100;

          return (
            <div
              key={card.title}
              className={`bg-white rounded-lg p-4 border transition-all duration-200 hover:shadow-md ${
                isAtLimit
                  ? "border-red-200 bg-red-50"
                  : isNearLimit
                  ? "border-yellow-200 bg-yellow-50"
                  : "border-gray-200"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <card.icon className={`h-5 w-5 ${card.color}`} />
                  <span className="text-sm font-medium text-gray-700">
                    {card.title}
                  </span>
                </div>
                <span
                  className={`text-sm font-medium ${
                    isAtLimit
                      ? "text-red-600"
                      : isNearLimit
                      ? "text-yellow-600"
                      : "text-gray-600"
                  }`}
                >
                  {card.used} / {card.limit}
                </span>
              </div>

              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    isAtLimit
                      ? "bg-red-500"
                      : isNearLimit
                      ? "bg-yellow-500"
                      : "bg-primary-500"
                  }`}
                  style={{ width: `${percentage}%` }}
                />
              </div>

              {isNearLimit && (
                <p
                  className={`text-xs mt-2 ${
                    isAtLimit ? "text-red-600" : "text-yellow-600"
                  }`}
                >
                  {isAtLimit ? "Limit reached!" : "Approaching limit"}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
