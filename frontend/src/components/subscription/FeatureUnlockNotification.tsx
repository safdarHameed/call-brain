"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  X,
  Unlock,
  Bot,
  Phone,
  Users,
  Files,
  BarChart3,
  Zap,
  Crown,
  CheckCircle,
} from "lucide-react";

interface Feature {
  icon: React.ReactNode;
  title: string;
  description: string;
  category: "core" | "advanced" | "premium";
}

interface FeatureUnlockNotificationProps {
  planName: string;
  onDismiss?: () => void;
  onExploreFeature?: (feature: Feature) => void;
}

const UNLOCKED_FEATURES: Feature[] = [
  {
    icon: <Bot className="h-5 w-5 text-purple-600" />,
    title: "Advanced Voice Agents",
    description:
      "Create sophisticated AI agents with custom voices and personalities",
    category: "core",
  },
  {
    icon: <Phone className="h-5 w-5 text-green-600" />,
    title: "Premium Phone Numbers",
    description: "Access to premium phone numbers in multiple countries",
    category: "core",
  },
  {
    icon: <Users className="h-5 w-5 text-blue-600" />,
    title: "Unlimited Clients",
    description:
      "Manage unlimited clients and their voice agent configurations",
    category: "advanced",
  },
  {
    icon: <Files className="h-5 w-5 text-orange-600" />,
    title: "Large Knowledge Base",
    description:
      "Upload large documents and create comprehensive knowledge bases",
    category: "advanced",
  },
  {
    icon: <BarChart3 className="h-5 w-5 text-indigo-600" />,
    title: "Advanced Analytics",
    description: "Detailed call analytics, performance metrics, and insights",
    category: "premium",
  },
  {
    icon: <Zap className="h-5 w-5 text-yellow-600" />,
    title: "Priority Support",
    description: "24/7 priority support with dedicated account manager",
    category: "premium",
  },
];

export function FeatureUnlockNotification({
  planName,
  onDismiss,
  onExploreFeature,
}: FeatureUnlockNotificationProps) {
  const [isVisible, setIsVisible] = useState(true);

  const handleDismiss = () => {
    setIsVisible(false);
    onDismiss?.();
  };

  const handleExploreFeature = (feature: Feature) => {
    onExploreFeature?.(feature);
  };

  const getCategoryColor = (category: Feature["category"]) => {
    switch (category) {
      case "core":
        return "bg-blue-100 text-blue-800";
      case "advanced":
        return "bg-purple-100 text-purple-800";
      case "premium":
        return "bg-yellow-100 text-yellow-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (!isVisible) return null;

  return (
    <div className="relative mb-6">
      <Card className="border-2 border-yellow-200 bg-gradient-to-br from-yellow-50 to-orange-50">
        <CardContent className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                <Crown className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Unlock className="h-5 w-5 text-yellow-600" />
                  Premium Features Unlocked!
                </h3>
                <p className="text-sm text-gray-600">
                  Your{" "}
                  <Badge className="bg-black text-white text-xs mx-1">
                    {planName}
                  </Badge>
                  plan gives you access to these powerful features:
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-gray-500 hover:text-gray-700"
              onClick={handleDismiss}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {UNLOCKED_FEATURES.map((feature, index) => (
              <div
                key={index}
                className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 hover:border-gray-300 transition-colors cursor-pointer group"
                onClick={() => handleExploreFeature(feature)}
              >
                <div className="flex-shrink-0">{feature.icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-medium text-gray-900 text-sm group-hover:text-blue-600 transition-colors">
                      {feature.title}
                    </h4>
                    <Badge
                      className={`text-xs ${getCategoryColor(
                        feature.category
                      )}`}
                    >
                      {feature.category}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
                <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
              </div>
            ))}
          </div>

          {/* Call to Action */}
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">
                Ready to explore these features? Start building your voice
                agents!
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="bg-yellow-600 hover:bg-yellow-700 text-white"
                  onClick={() => onExploreFeature?.(UNLOCKED_FEATURES[0])}
                >
                  Start Building
                </Button>
                <Button variant="outline" size="sm" onClick={handleDismiss}>
                  Later
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
