"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { AIProvidersCard } from "@/components/agency/AIProvidersCard";
import { ClientsManagement } from "@/components/agency/ClientsManagement";
import { useAgencyStats } from "@/hooks/api/useAgencyStats";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { ROUTES } from "@/constants/config";
// Removed old branding system - using CSS variables now
import {
  Users,
  Bot,
  Phone,
  Files,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Activity,
  Cog,
  Settings,
  CreditCard,
  Building,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AgencyDashboardContentProps {
  activeSection: string;
}

export function AgencyDashboardContent({
  activeSection,
}: AgencyDashboardContentProps) {
  const renderContent = () => {
    switch (activeSection) {
      case "dashboard":
        return <AgencyDashboardOverview />;
      case "clients":
        return <ClientsManagement />;
      case "settings":
        return <AgencySettingsSection />;
      default:
        return <AgencyDashboardOverview />;
    }
  };

  return (
    <div className="flex-1 overflow-auto p-4">
      <div className="h-full overflow-hidden">
        <div className="p-8 h-full overflow-auto">{renderContent()}</div>
      </div>
    </div>
  );
}

function AgencyDashboardOverview() {
  const router = useRouter();
  const { data: dashboardStats, isLoading: statsLoading } = useAgencyStats();
  // const { status: subscriptionStatus } = useSubscriptionStatus(); // Unused in new design for now

  // Show loading state while fetching data
  if (statsLoading) {
    return (
      <div className="space-y-8">
        <div className="h-48 bg-gray-100 rounded-3xl animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <Card key={i} className="h-40 rounded-[2rem]">
              <CardContent className="p-8">
                <div className="animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-1/2 mb-6"></div>
                  <div className="h-10 bg-gray-200 rounded w-1/4"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 font-sans">
      {/* 1. Welcome Banner */}
      <div className="relative overflow-hidden rounded-[2rem] bg-slate-900 shadow-2xl">
         {/* Deep Dark Gradient Background */}
         <div className="absolute inset-0 bg-gradient-to-r from-primary-950 via-primary-900 to-primary-800"></div>
         
         {/* Texture Overlay */}
         <div 
            className="absolute inset-0 opacity-10 mix-blend-overlay" 
            style={{ backgroundImage: 'radial-gradient(circle at 80% 20%, white 0%, transparent 20%)' }} 
         />
         <div className="absolute right-0 top-0 h-full w-2/3 bg-gradient-to-l from-primary-500/20 to-transparent transform skew-x-12"></div>
         
         <div className="relative z-10 p-10 md:p-12 text-white">
           <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight">Welcome to Your Agency</h1>
           <p className="text-white/80 text-lg max-w-2xl font-light leading-relaxed">
             Scale your operations and manage your clients with the next generation of agency tools.
           </p>
         </div>
      </div>

      {/* 2. Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Total Clients Card */}
        <Card className="rounded-[2.5rem] border-2 border-primary-100/50 shadow-sm hover:shadow-md transition-shadow bg-white overflow-hidden relative">
          <CardContent className="p-10 flex items-center justify-between relative z-10">
            <div className="space-y-6">
               <p className="text-xs font-bold tracking-widest text-slate-400 uppercase">Total Clients</p>
               <h2 className="text-5xl font-bold text-gray-900">{dashboardStats?.data.clientCount || 0}</h2>
               <div className="inline-flex items-center px-3 py-1 rounded-full bg-primary-50 border border-primary-100">
                 <span className="text-[10px] font-bold text-primary-700 uppercase tracking-wide">
                   Limit: {dashboardStats?.data.maxClients || "Unlimited"}
                 </span>
               </div>
            </div>
            <div className="h-16 w-16 bg-primary-600 rounded-2xl shadow-lg shadow-primary-200 flex items-center justify-center text-white transform rotate-3 transition-transform hover:rotate-6">
               <Users className="h-8 w-8" />
            </div>
          </CardContent>
          {/* Subtle Glow */}
          <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-primary-50 rounded-full blur-3xl opacity-50 pointer-events-none"></div>
        </Card>

        {/* Active Subscriptions Card */}
        <Card className="rounded-[2.5rem] border-2 border-primary-100/50 shadow-sm hover:shadow-md transition-shadow bg-white overflow-hidden relative">
          <CardContent className="p-10 flex items-center justify-between relative z-10">
            <div className="space-y-6">
               <p className="text-xs font-bold tracking-widest text-slate-400 uppercase">Active Subscription</p>
               <h2 className="text-4xl font-bold text-gray-900 truncate max-w-[200px] tracking-tight" title={dashboardStats?.data.planName || "None"}>
                  {dashboardStats?.data.planName || "None"}
               </h2>
               <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-100">
                 {dashboardStats?.data.trialEnd ? (
                   <>
                    <Activity className="h-3 w-3 text-slate-400" />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Trial ends: {new Date(dashboardStats.data.trialEnd).toLocaleDateString()}</span>
                   </>
                 ) : (
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Active</span>
                 )}
               </div>
            </div>
             <div className="h-16 w-16 bg-primary-600 rounded-2xl shadow-lg shadow-primary-200 flex items-center justify-center text-white transform -rotate-3 transition-transform hover:-rotate-6">
               <CreditCard className="h-8 w-8" />
            </div>
          </CardContent>
           {/* Subtle Glow */}
           <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-primary-50 rounded-full blur-3xl opacity-50 pointer-events-none"></div>
        </Card>
      </div>

      {/* 3. Quick Actions */}
      <div className="bg-slate-50/50 rounded-[3rem] p-10">
         <div className="mb-10">
            <h3 className="text-2xl font-bold text-gray-900">Quick Actions</h3>
            <p className="text-slate-500 mt-2 font-medium">Power through your workflow with specialized tools.</p>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Manage Clients - Primary Big Button */}
            <button 
              onClick={() => router.push(ROUTES.AGENCY_CLIENTS)}
              className="group relative flex flex-col items-center justify-center gap-6 p-10 h-64 rounded-[2.5rem] bg-gradient-to-b from-primary-500 to-primary-700 text-white shadow-xl shadow-primary-200 hover:shadow-2xl hover:shadow-primary-300 transition-all duration-300 transform hover:-translate-y-1"
            >
              <div className="h-20 w-20 bg-white/20 rounded-3xl flex items-center justify-center backdrop-blur-sm group-hover:scale-110 transition-transform duration-300">
                 <Users className="h-10 w-10 text-white" />
              </div>
              <span className="font-bold text-lg tracking-wide">Manage Clients</span>
            </button>

            {/* Configure SaaS - Glass/White Button */}
            <button 
              onClick={() => router.push(ROUTES.AGENCY_SAAS_CONFIG)}
              className="group flex flex-col items-center justify-center gap-6 p-10 h-64 rounded-[2.5rem] bg-white text-slate-800 shadow-xl shadow-slate-100 hover:shadow-2xl hover:shadow-slate-200 transition-all duration-300 transform hover:-translate-y-1"
            >
              <div className="h-20 w-20 bg-primary-50 rounded-3xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                 <Cog className="h-10 w-10 text-primary-900" />
              </div>
              <span className="font-bold text-lg tracking-wide">Configure SaaS</span>
            </button>

            {/* Whitelabel Settings - Glass/White Button */}
            <button 
              onClick={() => router.push(ROUTES.AGENCY_SETTINGS)}
               className="group flex flex-col items-center justify-center gap-6 p-10 h-64 rounded-[2.5rem] bg-white text-slate-800 shadow-xl shadow-slate-100 hover:shadow-2xl hover:shadow-slate-200 transition-all duration-300 transform hover:-translate-y-1"
            >
              <div className="h-20 w-20 bg-primary-50 rounded-3xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                 <Building className="h-10 w-10 text-primary-900" />
              </div>
              <span className="font-bold text-lg tracking-wide">WhiteLabel Settings</span>
            </button>
         </div>
      </div>
    </div>
  );
}

function SaaSConfiguratorSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">SaaS Configurator</h1>
        <p className="text-gray-600 mt-2">
          Configure your SaaS platform settings and integrations
        </p>
      </div>

      {/* AI Providers Configuration */}
      <AIProvidersCard />

      {/* Stripe Connect Integration */}
      {/* <StripeConnectCard /> */}

      {/* Configuration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              AI Providers
            </CardTitle>
            <CardDescription>
              Configure Voice AI and AI Platform integrations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">Voice AI</span>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-xs text-green-600">Connected</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">AI Platform</span>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-xs text-green-600">Connected</span>
                </div>
              </div>
              <Button variant="outline" size="sm" className="w-full mt-3">
                <Settings className="h-4 w-4 mr-2" />
                Configure
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Billing & Plans
            </CardTitle>
            <CardDescription>
              Manage subscription plans and billing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="text-sm">
                <p className="font-medium">Current Plan: Enterprise</p>
                <p className="text-gray-500">$299/month</p>
              </div>
              <div className="text-sm">
                <p className="text-gray-500">Next billing: Jan 15, 2025</p>
              </div>
              <Button variant="outline" size="sm" className="w-full mt-3">
                <CreditCard className="h-4 w-4 mr-2" />
                Manage Billing
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building className="h-5 w-5" />
              White Label
            </CardTitle>
            <CardDescription>Customize branding and appearance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="text-sm">
                <p className="font-medium">Brand: VoiceAI Pro</p>
                <p className="text-gray-500">Custom domain configured</p>
              </div>
              <Button variant="outline" size="sm" className="w-full mt-3">
                <Building className="h-4 w-4 mr-2" />
                Customize
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Advanced Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Advanced Configuration</CardTitle>
          <CardDescription>
            Advanced settings for your SaaS platform
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="font-medium">API Configuration</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Rate Limiting</span>
                  <span className="text-sm text-green-600">Enabled</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">API Keys</span>
                  <span className="text-sm text-blue-600">12 Active</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Webhooks</span>
                  <span className="text-sm text-green-600">Configured</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-medium">Security Settings</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">2FA Required</span>
                  <span className="text-sm text-green-600">Enabled</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">IP Whitelist</span>
                  <span className="text-sm text-blue-600">5 IPs</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Audit Logs</span>
                  <span className="text-sm text-green-600">Active</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AgencySettingsSection() {
  // Removed old branding system - using CSS variables now
  const isLoading = false;
  const error = null;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Agency Settings</h1>
          <p className="text-gray-600 mt-2">
            Manage your agency account and preferences
          </p>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-2 text-gray-600">Loading settings...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Agency Settings</h1>
        <p className="text-gray-600 mt-2">
          Manage your agency account and preferences
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600 text-sm">{String(error)}</p>
        </div>
      )}

      {/* Brand Color Display */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building className="h-5 w-5" />
            Current Brand Color
          </CardTitle>
          <CardDescription>
            Your current brand color is being used throughout the application
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg border-2 border-gray-200 bg-primary-500" />
            <div>
              <p className="font-medium text-gray-900">Brand Color</p>
              <p className="text-sm text-gray-600">Using CSS variables</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Settings Navigation */}
      <Card>
        <CardHeader>
          <CardTitle>Settings Management</CardTitle>
          <CardDescription>
            Access detailed settings and configuration options
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Button
              className="w-full justify-start"
              variant="outline"
              onClick={() => (window.location.href = "/agency/settings")}
            >
              <Settings className="h-4 w-4 mr-2" />
              Go to Settings
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
