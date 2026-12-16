"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StripeConnectCard } from "@/components/stripe/StripeConnectCard";
import { CreateClientPlanDialog } from "@/components/plans/CreateClientPlanDialog";
import { ClientPlansList } from "@/components/plans/ClientPlansList";
// Removed old branding system - using CSS variables now
import {
  Building2,
  Users,
  CreditCard,
  Settings,
  ArrowRight,
  CheckCircle,
  Lock,
  Plus,
} from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useStripeAccountStatus } from "@/hooks/api/useStripe";
import { VideoGuideButton } from "@/components/common/VideoGuideButton";

export function AgencySaaSConfiguratorContent() {
  const [activeStep, setActiveStep] = useState(1);
  const [activeTab, setActiveTab] = useState("connect-stripe");
  // Removed old branding system - using CSS variables now

  // Mock Stripe connection status - replace with actual hook
  const { data: stripeStatusData } = useStripeAccountStatus();
  const stripeStatus = stripeStatusData?.data?.data;
  const isStripeConnected = stripeStatus?.connected || false;
  const isStripeEnabled = stripeStatus?.status === "enabled";

  const steps = [
    {
      id: 1,
      title: "Configure Agency Settings",
      description: "Set up your agency branding and preferences",
      icon: Building2,
      completed: true,
    },
    {
      id: 2,
      title: "Connect Payment Processing",
      description: "Set up Stripe to accept payments from clients",
      icon: CreditCard,
      completed: false,
    },
    {
      id: 3,
      title: "Create Client Plans",
      description: "Define pricing plans for your clients",
      icon: Users,
      completed: false,
    },
    {
      id: 4,
      title: "Launch Your Platform",
      description: "Start accepting clients and generating revenue",
      icon: Settings,
      completed: false,
    },
  ];

  const handleTabClick = (tab: string) => {
    if (tab === "client-plans" && !isStripeConnected) {
      return; // Prevent navigation if Stripe not connected
    }
    setActiveTab(tab);
  };

  return (
    <div className="h-full overflow-auto">
      <div className="p-8">
        {/* Header */}
        <div className="mb-8 flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              SaaS Configurator
            </h1>
            <p className="text-gray-600">
              Configure your client plans and subscription settings.
            </p>
          </div>
          <VideoGuideButton guideTitle="Pricing Plans" variant="outline" label="Pricing Plans Guide" />
        </div>

        {/* Tabs */}
        <div className="w-full">
          <div className="border-b border-gray-200 mb-8">
            <nav className="flex space-x-8">
              <button
                onClick={() => handleTabClick("connect-stripe")}
                className={cn(
                  "py-2 px-1 border-b-2 font-medium text-sm transition-colors",
                  activeTab === "connect-stripe"
                    ? "font-semibold border-primary-500 text-primary-500"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                )}
              >
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  Connect Stripe
                </div>
              </button>
              <button
                onClick={() => handleTabClick("client-plans")}
                disabled={!isStripeConnected}
                className={cn(
                  "py-2 px-1 border-b-2 font-medium text-sm transition-colors",
                  activeTab === "client-plans"
                    ? "font-semibold border-primary-500 text-primary-500"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300",
                  !isStripeConnected &&
                    "opacity-50 cursor-not-allowed hover:text-gray-500 hover:border-transparent"
                )}
              >
                <div className="flex items-center gap-2">
                  {!isStripeConnected ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <Users className="h-4 w-4" />
                  )}
                  Client Plans
                  {!isStripeConnected && (
                    <span className="text-xs text-gray-400">(Locked)</span>
                  )}
                </div>
              </button>
            </nav>
          </div>

          {/* Tab Content */}
          {activeTab === "connect-stripe" && (
            <div className="space-y-6">
              {/* Stripe Setup Card */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                {/* Header with Logo */}
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center shadow-lg">
                    <Image
                      src="/stripe.jpeg"
                      alt="Stripe"
                      width={24}
                      height={24}
                      className="rounded w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      Stripe Integration
                    </h3>
                    <p className="text-sm text-gray-500">
                      Global payment gateway with APIs
                    </p>
                  </div>
                </div>

                {/* Description */}
                <p className="text-gray-600 text-sm mb-6">
                  Connect your Stripe account to enable payment processing for
                  client subscription plans. This is required before you can
                  create any client plans.
                </p>

                {/* Stripe Connect Component */}
                <StripeConnectCard />
              </div>

              {/* Setup Steps */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Setup Steps
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center bg-green-100`}
                    >
                      <span className={`text-xs font-medium text-green-600`}>
                        1
                      </span>
                    </div>
                    <span className={`text-sm text-gray-700`}>
                      Connect your Stripe account above
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center bg-green-100`}
                    >
                      <span className={`text-xs font-medium text-green-600`}>
                        2
                      </span>
                    </div>
                    <span className={`text-sm text-gray-700`}>
                      Create client plans in the next tab
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center bg-green-100`}
                    >
                      <span className={`text-xs font-medium text-green-600`}>
                        3
                      </span>
                    </div>
                    <span className="text-sm text-gray-700">
                      Clients can now subscribe to your plans
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "client-plans" && (
            <div className="space-y-6">
              {/* Header with Create Button */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">
                    Client Plans
                  </h2>
                  <p className="text-gray-600 text-sm">
                    Configure plans that your clients can subscribe to.
                  </p>
                </div>
                <CreateClientPlanDialog
                  trigger={
                    <Button className="gap-2 bg-primary-500 text-on-primary hover:bg-primary-600">
                      <Plus className="h-4 w-4" />
                      Create Plan
                    </Button>
                  }
                />
              </div>

              {/* Plans List */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <ClientPlansList />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
