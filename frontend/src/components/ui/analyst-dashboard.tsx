"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  Search,
  TrendingUp,
  ChevronLeft,
  Plus,
  History,
} from "lucide-react";

interface AnalystDashboardProps {
  title?: string;
}

const analysisCards = [
  {
    id: "market-competitive",
    title: "Market & Competitive Intelligence",
    icon: BarChart3,
    description:
      "Analyze market trends, competitor strategies, and industry dynamics",
    color: "from-purple-500 to-blue-500",
  },
  {
    id: "company-research",
    title: "Company Research",
    icon: Search,
    description:
      "Deep dive into company profiles, financials, and business models",
    color: "from-blue-500 to-cyan-500",
  },
  {
    id: "macro-economic",
    title: "Macro Economic & Systemic Analysis",
    icon: TrendingUp,
    description:
      "Understand broader economic patterns and systemic relationships",
    color: "from-cyan-500 to-purple-500",
  },
];

export function AnalystDashboard({
  title = "Market Analysis",
}: AnalystDashboardProps) {
  return (
    <div className="flex-1 flex flex-col bg-gradient-to-br from-gray-50 to-purple-50/30 min-h-screen p-4">
      <div className="flex flex-col h-full bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-8 border-b border-gray-100/50">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              className="p-2 hover:bg-purple-50"
            >
              <ChevronLeft className="w-4 h-4 text-gray-600" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
              <p className="text-sm text-gray-500 mt-1">Browse & Select</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="p-2 hover:bg-purple-50"
            >
              <History className="w-4 h-4 text-gray-600" />
              <span className="ml-2 text-sm text-gray-600">History</span>
            </Button>
            <Button
              className="bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600 shadow-lg"
              size="sm"
            >
              <Plus className="w-4 h-4 mr-2" />
              New Topic
            </Button>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-8">
          <div className="max-w-6xl mx-auto">
            {/* Browse & Select Section */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-1 h-6 bg-gradient-to-b from-purple-500 to-pink-500 rounded-full"></div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Browse & Select
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {analysisCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <Card
                      key={card.id}
                      className="group relative overflow-hidden border border-gray-100/50 hover:border-purple-200/50 transition-all duration-300 hover:shadow-xl cursor-pointer"
                    >
                      <div className="p-6">
                        {/* Icon */}
                        <div
                          className={`w-14 h-14 bg-gradient-to-r ${card.color} rounded-2xl flex items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}
                        >
                          <Icon className="w-7 h-7 text-white" />
                        </div>

                        {/* Content */}
                        <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-purple-700 transition-colors">
                          {card.title}
                        </h3>
                        <p className="text-sm text-gray-600 leading-relaxed">
                          {card.description}
                        </p>
                      </div>

                      {/* Hover Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 to-pink-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                      {/* Bottom Border */}
                      <div
                        className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${card.color} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
                      />
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Additional Features Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-12">
              <Card className="p-6 border border-gray-100/50 bg-gradient-to-br from-purple-50/50 to-white">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
                    <BarChart3 className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Quick Insights
                  </h3>
                </div>
                <p className="text-sm text-gray-600 mb-4">
                  Get rapid analysis and insights on any topic with our
                  AI-powered research tools.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-purple-200 text-purple-600 hover:bg-purple-50"
                >
                  Get Started
                </Button>
              </Card>

              <Card className="p-6 border border-gray-100/50 bg-gradient-to-br from-blue-50/50 to-white">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center">
                    <Search className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Custom Research
                  </h3>
                </div>
                <p className="text-sm text-gray-600 mb-4">
                  Define your own research parameters and let our platform
                  deliver tailored insights.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-blue-200 text-blue-600 hover:bg-blue-50"
                >
                  Learn More
                </Button>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
