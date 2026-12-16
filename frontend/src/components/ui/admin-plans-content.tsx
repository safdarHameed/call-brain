"use client";

import { useState } from "react";
import { AgencyPlansList } from "@/components/plans/AgencyPlansList";
import { CreateAgencyPlanDialog } from "@/components/plans/CreateAgencyPlanDialog";
import { AdminStripeConnectCard } from "@/components/stripe/AdminStripeConnectCard";
import { Button } from "@/components/ui/button";

import {
  Shield,
  Plus,
  AlertTriangle,
  CreditCard,
  Settings,
} from "lucide-react";

export function AdminPlansContent() {
  const [activeTab, setActiveTab] = useState("subscription-plans");

  return (
    <div className="h-full overflow-auto">
      <div className="p-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            SaaS Configurator
          </h1>
          <p className="text-gray-600">
            Configure your SaaS platform settings and subscription plans.
          </p>
        </div>

        {/* Tabs */}
        <div className="w-full">
          <div className="border-b border-gray-200 mb-8">
            <nav className="flex space-x-8">
              <button
                onClick={() => setActiveTab("connect-stripe")}
                className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === "connect-stripe"
                    ? "border-black text-black"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  Connect Stripe
                </div>
              </button>
              <button
                onClick={() => setActiveTab("subscription-plans")}
                className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === "subscription-plans"
                    ? "border-black text-black"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4" />
                  Subscription Plans
                </div>
              </button>
            </nav>
          </div>

          {/* Tab Content */}
          {activeTab === "connect-stripe" && (
            <div className="space-y-6">
              {/* Stripe Setup Card */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <CreditCard className="h-6 w-6 text-black" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Stripe Integration
                    </h3>
                    <p className="text-gray-600 text-sm mb-4">
                      Connect your Stripe account to enable payment processing
                      for subscription plans. This is required before you can
                      create any subscription plans.
                    </p>
                    <AdminStripeConnectCard />
                  </div>
                </div>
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
                      <span
                        className={`text-xs font-medium text-green-600`}
                      >
                        1
                      </span>
                    </div>
                    <span
                      className={`text-sm text-gray-700`}
                    >
                      Connect your Stripe account above

                    </span>
                  </div>
                  <div className="flex items-center gap-3">

                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center bg-green-100`}
                    >
                      <span
                        className={`text-xs font-medium text-green-600`}
                      >
                        2
                      </span>
                    </div>
                    <span
                      className={`text-sm text-gray-700`}
                    >
                      Create subscription plans in the next tab

                    </span>
                  </div>
                  <div className="flex items-center gap-3">

                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center bg-green-100`}
                    >
                      <span
                        className={`text-xs font-medium text-green-600`}
                      >
                        3
                      </span>
                    </div>
                    <span className="text-sm text-gray-700">
                      Agencies can now subscribe to your plans
                    </span>
                  </div>
                </div>
              
              </div>
            </div>
          )}

          {activeTab === "subscription-plans" && (
            <div className="space-y-6">
              {/* Header with Create Button */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">
                    Subscription Plans
                  </h2>
                  <p className="text-gray-600 text-sm">
                    Configure plans that your agencies can subscribe to.
                  </p>
                </div>
                <CreateAgencyPlanDialog
                  trigger={
                    <Button className="gap-2 bg-black hover:bg-gray-800">
                      <Plus className="h-4 w-4" />
                      Create Plan
                    </Button>
                  }
                />
              </div>

              {/* Plans List */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <AgencyPlansList />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
