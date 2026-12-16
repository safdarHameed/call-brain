"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ROUTES } from "@/constants/config";
import { UnifiedSidebar } from "@/components/ui/unified-sidebar";
import { ContentArea } from "@/components/ui/content-area";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TwilioIntegrationDialog } from "@/components/integrations/TwilioIntegrationDialog";
import { GoogleCalendarConnect } from "@/components/google/GoogleCalendarConnect";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { CheckCircle, Settings } from "lucide-react";
import Image from "next/image";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { PlansSelectionDialog } from "@/components/plans/PlansSelectionDialog";
import { useFilteredClientNavigation } from "@/hooks/useFilteredNavigation";

export default function ClientIntegrationsPage() {
  const { state } = useAuth();
  const router = useRouter();
  const filteredNavigationItems = useFilteredClientNavigation();

  const [twilioDialogOpen, setTwilioDialogOpen] = useState(false);
  const { data: settingsData } = useClientSettings();

  useEffect(() => {
    if (!state.loading && !state.isAuthenticated) {
      router.push(ROUTES.LOGIN);
    } else if (state.user && state.user.role !== "client") {
      switch (state.user.role) {
        case "admin":
          router.push(ROUTES.ADMIN);
          break;
        case "agency":
          router.push(ROUTES.AGENCY);
          break;
        default:
          router.push(ROUTES.LOGIN);
      }
    }
  }, [state, router]);
  // Plans dialog state
  const [plansDialogOpen, setPlansDialogOpen] = useState(false);


  const handleBuyPlan = () => {
    setPlansDialogOpen(true);
  };

  // Subscription status for footer card
  const { data: subscriptionData, isLoading: subscriptionLoading } = useSubscriptionStatus();
  const subscription = subscriptionData?.subscription;
  if (state.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-primary-50/30">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-lg text-gray-600">Loading...</span>
        </div>
      </div>
    );
  }

  if (!state.isAuthenticated || state.user?.role !== "client") {
    return null;
  }

  const isConfigured = settingsData?.data?.hasTwilioCredentials || false;

  return (
    <div className="flex h-screen bg-gradient-to-br from-primary-50 via-white to-primary-50/30">
      <UnifiedSidebar
        navigationItems={filteredNavigationItems}
        activeItem="integrations"
        basePath={ROUTES.CLIENT}
        userRole="Client User"
      />
      <ContentArea>
        <div className="space-y-6 p-8">
          {/* Header */}
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Integrations</h1>
            <p className="text-gray-600 mt-2">
              Take your journey to the next level with add-ons and integrations.
            </p>
          </div>

          {/* Tabs */}
          <div className="flex gap-8 border-b border-gray-200">
            <button
              onClick={() => setActiveTab("third-party")}
              className="pb-3 px-1 text-sm font-medium border-b-2 border-primary-500 text-primary-600"
            >
              Third-Party
            </button>
          </div>

          {/* Content */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl">
            {/* Twilio Integration Card */}
            <Card className="p-6 text-center hover:shadow-lg transition-shadow border border-gray-200 relative">
              <CardContent className="space-y-4 p-0">
                <div className="flex justify-center relative">
                  <div className="w-12 h-12 rounded-lg bg-red-50 flex items-center justify-center">
                    <Image
                      src="/twilio-icon.svg"
                      alt="Twilio"
                      width={32}
                      height={32}
                      className="w-8 h-8"
                    />
                  </div>
                  {/* Status Badge */}
                  <div className="absolute -top-2 -right-2">
                    <Badge
                      variant={isConfigured ? "default" : "secondary"}
                      className={`text-xs ${isConfigured
                          ? "bg-green-100 text-green-800 border-green-200"
                          : "bg-gray-100 text-gray-600 border-gray-200"
                        }`}
                    >
                      {isConfigured ? "Connected" : "Configure"}
                    </Badge>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">Twilio</h3>
                    {isConfigured && (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    )}
                  </div>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Integrate with Twilio to manage phone numbers and enable
                    voice calling for your AI agents.
                  </p>
                </div>
                <Button
                  variant={isConfigured ? "default" : "outline"}
                  className={`w-full mt-4 ${isConfigured
                      ? ""
                      : "border-gray-300 text-gray-700 hover:bg-gray-50"
                    }`}
                  onClick={subscription ? () =>  setTwilioDialogOpen(true) : handleBuyPlan}
                >
                  {isConfigured ? (
                    <>
                      <Settings className="h-4 w-4 mr-2" />
                      Configure
                    </>
                  ) : (
                    "Connect"
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Google Calendar Integration */}
            <GoogleCalendarConnect />

            {/* Placeholder card for visual balance */}
            <Card className="p-6 text-center border border-gray-200 opacity-50">
              <CardContent className="space-y-4 p-0">
                <div className="flex justify-center">
                  <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center">
                    <div className="w-8 h-8 bg-gray-300 rounded"></div>
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold text-gray-400 mb-2">
                    Coming Soon
                  </h3>
                  <p className="text-sm text-gray-400 leading-relaxed">
                    More integrations will be available soon.
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="w-full mt-4 border-gray-200 text-gray-400"
                  disabled
                >
                  Coming Soon
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Twilio Integration Dialog */}
        <TwilioIntegrationDialog
          open={twilioDialogOpen}
          onOpenChange={setTwilioDialogOpen}
        />
        <PlansSelectionDialog
          open={plansDialogOpen}
          onOpenChange={setPlansDialogOpen}
        />
      </ContentArea>
    </div>
  );
}
