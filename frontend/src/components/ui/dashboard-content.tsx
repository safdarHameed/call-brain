"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus,
  Search,
  MessageSquare,
  Activity,
  Users,
  AlertTriangle,
  Settings,
  Loader2,
  ShoppingCart,
  PlusCircle,
  List,
  Clock,
  Phone,
  Zap,
  Bot,
} from "lucide-react";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { AgentsPageLayout } from "@/components/agents/AgentsPageLayout";
import { PhoneNumbersList } from "@/components/phone-numbers/PhoneNumbersList";
import { RegisterPhoneNumberDialog } from "@/components/phone-numbers/RegisterPhoneNumberDialog";
import { BrowseNumbersDialog } from "@/components/phone-numbers/BrowseNumbersDialog";
import { CallLogsPageLayout } from "@/components/call-logs/CallLogsPageLayout";
import { ContentArea } from "@/components/ui/content-area";
import { UsageWidget } from "@/components/ui/usage-widget";
import { AnalyticsDashboard } from "@/components/analytics/AnalyticsDashboard";
import { StructuredOutputsPage } from "@/components/post-call-analysis/StructuredOutputsPage";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DashboardContentProps {
  activeSection: string;
}

export function DashboardContent({ activeSection }: DashboardContentProps) {
  const renderContent = () => {
    switch (activeSection) {
      case "dashboard":
        return <DashboardOverview />;
      case "agents":
        return <AgentsSection />;
      case "functions":
        return <FunctionsSection />;
      case "files":
        return <FilesSection />;
      case "knowledgebase":
        return <KnowledgebaseSection />;
      case "phone-numbers":
        return <PhoneNumbersSection />;
      case "call-logs":
        return <CallLogsSection />;
      case "post-call-analysis":
        return <PostCallAnalysisSection />;
      case "integrations":
        return <IntegrationsSection />;
      case "settings":
        return <SettingsSection />;
      default:
        return <DashboardOverview />;
    }
  };

  return (
    <ContentArea
      className="bg-gradient-to-br from-gray-50 to-primary-50/30"
      innerClassName="h-full overflow-auto"
    >
      {renderContent()}
    </ContentArea>
  );
}

function DashboardOverview() {
  return (
    <div className="space-y-8 p-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">
          Welcome back! Here's what's happening with your voice agents.
        </p>
      </div>

      {/* Usage Widget */}
      <UsageWidget />

      {/* Analytics Dashboard */}
      <AnalyticsDashboard />
    </div>
  );
}

function AgentsSection() {
  return <AgentsPageLayout />;
}

function FunctionsSection() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Functions</h1>
          <p className="text-gray-600 mt-2">
            Custom functions for your voice agents
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Create Function
        </Button>
      </div>
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-gray-500">
            No functions created yet. Create your first function to get started.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function FilesSection() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Files</h1>
          <p className="text-gray-600 mt-2">
            Manage your uploaded files and documents
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Upload File
        </Button>
      </div>
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-gray-500">
            No files uploaded yet. Upload your first file to get started.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function KnowledgebaseSection() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Knowledgebase</h1>
          <p className="text-gray-600 mt-2">
            Manage your AI knowledge and training data
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Knowledge
        </Button>
      </div>
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-gray-500">
            No knowledge entries yet. Add your first knowledge entry to get
            started.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function PhoneNumbersSection() {
  const { data: settingsData, isLoading: settingsLoading } =
    useClientSettings();
  const isConfigured = settingsData?.data?.hasTwilioCredentials || false;
  const [registerDialogOpen, setRegisterDialogOpen] = useState(false);
  const [browseDialogOpen, setBrowseDialogOpen] = useState(false);

  // Fetch registered numbers to determine onboarding state
  const { data: registeredData, isLoading: registeredLoading } =
    require("@/hooks/api/usePhoneNumbers").useRegisteredPhoneNumbers();
  const registeredNumbers = registeredData?.data?.phoneNumbers || [];

  // Loading state
  if (settingsLoading || registeredLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center py-16">
          <div className="flex items-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
            <span className="text-lg text-gray-600">
              Loading phone numbers...
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Show Twilio not configured warning
  if (!isConfigured) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="border-amber-200 bg-amber-50 max-w-lg w-full shadow-xl rounded-3xl">
          <CardContent className="flex items-center gap-4 p-8">
            <AlertTriangle className="h-10 w-10 text-amber-500 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="font-semibold text-amber-800 mb-1">
                Twilio Configuration Required
              </h3>
              <p className="text-amber-700 text-sm mb-3">
                You need to configure your Twilio credentials before you can
                manage phone numbers. Twilio is required to provision and manage
                phone numbers for your voice agents.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="border-amber-300 text-amber-800 hover:bg-amber-100"
                onClick={() => (window.location.href = "/client/integrations")}
              >
                <Settings className="h-4 w-4 mr-2" />
                Configure Twilio in Integrations
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Onboarding card if no numbers exist
  if (registeredNumbers.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen w-full bg-transparent">
        <div className="w-full max-w-xl flex flex-col items-center">
          <div className="bg-gradient-to-br from-primary-200 to-primary-300 rounded-full w-20 h-20 flex items-center justify-center mb-6">
            <Phone className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Phone Number
          </h1>
          <p className="text-gray-600 text-center mb-8 max-w-md">
            Need a new phone number for your business or want to transfer an
            existing number? You're in the right place. Set up your
            communication channels with ease by purchasing a new number or
            transferring your current one into the platform.
          </p>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="px-8 py-4 text-lg font-semibold flex items-center gap-2">
                <Phone className="w-5 h-5 mr-2" />
                New Phone Number
                <svg
                  className="ml-2 w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-56 mt-2">
              <DropdownMenuItem onClick={() => setBrowseDialogOpen(true)}>
                <ShoppingCart className="w-4 h-4 mr-2" />
                Buy a Number
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRegisterDialogOpen(true)}>
                <PlusCircle className="w-4 h-4 mr-2" />
                Import Number
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <RegisterPhoneNumberDialog
            open={registerDialogOpen}
            onOpenChange={setRegisterDialogOpen}
          />
          <BrowseNumbersDialog
            open={browseDialogOpen}
            onOpenChange={setBrowseDialogOpen}
          />
        </div>
      </div>
    );
  }

  // Show the list if numbers exist
  return (
    <PhoneNumbersList
      onRegisterNumber={() => setRegisterDialogOpen(true)}
      onBrowseNumbers={() => setBrowseDialogOpen(true)}
    />
  );
}

function CallLogsSection() {
  return <CallLogsPageLayout />;
}

function PostCallAnalysisSection() {
  return <StructuredOutputsPage />;
}

function IntegrationsSection() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Integrations</h1>
          <p className="text-gray-600 mt-2">
            Connect your voice agents with external services and tools
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Integration
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <Zap className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">3</div>
            <p className="text-xs text-muted-foreground">Currently connected</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available</CardTitle>
            <Settings className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">8</div>
            <p className="text-xs text-muted-foreground">Ready to connect</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Categories</CardTitle>
            <Bot className="h-4 w-4 text-black" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-black">6</div>
            <p className="text-xs text-muted-foreground">Integration types</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <Activity className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">11</div>
            <p className="text-xs text-muted-foreground">Total integrations</p>
          </CardContent>
        </Card>
      </div>

      {/* Popular Integrations */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-black">
                <MessageSquare className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Slack</CardTitle>
                <CardDescription>Communication</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Connect your voice agents to Slack channels for notifications and
              commands
            </p>
            <Button className="w-full">
              <Settings className="h-4 w-4 mr-2" />
              Configure
            </Button>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-500">
                <MessageSquare className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Gmail</CardTitle>
                <CardDescription>Email</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Integrate with Gmail for email-based voice agent interactions
            </p>
            <Button variant="outline" className="w-full">
              <Plus className="h-4 w-4 mr-2" />
              Connect
            </Button>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500">
                <Activity className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Calendar</CardTitle>
                <CardDescription>Productivity</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Schedule and manage appointments through voice commands
            </p>
            <Button className="w-full">
              <Settings className="h-4 w-4 mr-2" />
              Configure
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SettingsSection() {
  return (
    <div className="space-y-6 p-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600 mt-2">
          Manage your account and application settings
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Credits Management */}
        <Card className="hover:shadow-lg transition-shadow cursor-pointer">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500">
                <Zap className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Credits</CardTitle>
                <CardDescription>Manage credit balance</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Purchase credits, view balance, and track purchase history
            </p>
            <Button className="w-full" asChild>
              <a href="/client/settings/credits">
                <Settings className="h-4 w-4 mr-2" />
                Manage Credits
              </a>
            </Button>
          </CardContent>
        </Card>

        {/* Billing & Plans */}
        <Card className="hover:shadow-lg transition-shadow cursor-pointer">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500">
                <ShoppingCart className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Billing & Plans</CardTitle>
                <CardDescription>Manage subscriptions</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              View plans, manage subscriptions, and update billing information
            </p>
            <Button className="w-full" asChild>
              <a href="/client/settings/billing">
                <Settings className="h-4 w-4 mr-2" />
                Manage Billing
              </a>
            </Button>
          </CardContent>
        </Card>

        {/* Account Settings */}
        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500">
                <Users className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Account Settings</CardTitle>
                <CardDescription>Profile & preferences</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Update your account information and preferences
            </p>
            <Button variant="outline" className="w-full" disabled>
              <Settings className="h-4 w-4 mr-2" />
              Coming Soon
            </Button>
          </CardContent>
        </Card>

        {/* Notification Settings */}
        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500">
                <AlertTriangle className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Notifications</CardTitle>
                <CardDescription>Email & alerts</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Manage email and push notification preferences
            </p>
            <Button variant="outline" className="w-full" disabled>
              <Settings className="h-4 w-4 mr-2" />
              Coming Soon
            </Button>
          </CardContent>
        </Card>

        {/* Security Settings */}
        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-500">
                <Activity className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Security</CardTitle>
                <CardDescription>Password & access</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Manage password, two-factor authentication, and access controls
            </p>
            <Button variant="outline" className="w-full" disabled>
              <Settings className="h-4 w-4 mr-2" />
              Coming Soon
            </Button>
          </CardContent>
        </Card>

        {/* API Settings */}
        <Card className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-gray-500">
                <Bot className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">API & Integrations</CardTitle>
                <CardDescription>External connections</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Manage API keys, webhooks, and third-party integrations
            </p>
            <Button variant="outline" className="w-full" disabled>
              <Settings className="h-4 w-4 mr-2" />
              Coming Soon
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
