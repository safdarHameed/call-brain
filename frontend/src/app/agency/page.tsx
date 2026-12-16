"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AgencyLayout } from "@/components/layouts/AgencyLayout";
import { AgencyDashboardContent } from "@/components/ui/agency-dashboard-content";
import { useToastContext } from "@/providers/ToastProvider";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { useQueryClient } from "@tanstack/react-query";
import { subscriptionStateManager } from "@/utils/subscriptionState";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle,
  Users,
  Bot,
  Phone,
  Files,
  ArrowRight,
  Sparkles,
} from "lucide-react";

// Extract logic into a separate component so we can wrap it with Suspense
function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { success: showSuccess } = useToastContext();
  const queryClient = useQueryClient();
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const { data: subscriptionData, refetch: refetchSubscription } =
    useSubscriptionStatus();

  useEffect(() => {
    const subscriptionStatus = searchParams.get("subscription");

    if (subscriptionStatus === "success") {
      router.replace("/agency", { scroll: false });

      if (subscriptionStateManager.hasSuccessBeenShown()) {
        return;
      }

      refetchSubscription();
      queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
      queryClient.invalidateQueries({ queryKey: ["agency-stats"] });

      subscriptionStateManager.markSuccessShown();
      showSuccess("🎉 Welcome aboard! Your subscription is now active.");

      setTimeout(() => {
        setShowSuccessModal(true);
      }, 1000);
    }
  }, [searchParams, router, showSuccess, refetchSubscription, queryClient]);

  const handleGetStarted = () => {
    setShowSuccessModal(false);
    router.push("/agency/clients");
  };

  const handleExploreLater = () => {
    setShowSuccessModal(false);
  };

  return (
    <>
      <AgencyLayout activeItem="dashboard">
        <AgencyDashboardContent activeSection="dashboard" />
      </AgencyLayout>

      <Dialog open={showSuccessModal} onOpenChange={setShowSuccessModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center justify-center mb-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </div>
            <DialogTitle className="text-center text-2xl font-bold">
              🎉 Subscription Activated!
            </DialogTitle>
            <DialogDescription className="text-center mt-2">
              Welcome to your agency plan! You now have access to all premium
              features.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-6">
            {subscriptionData?.subscription?.plan && (
              <div className="flex justify-center">
                <Badge className="bg-black text-white px-4 py-2 text-sm">
                  <Sparkles className="h-4 w-4 mr-2" />
                  {subscriptionData.subscription.plan.name} Plan Active
                </Badge>
              </div>
            )}

            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-900 mb-3">
                🚀 Next Steps:
              </h4>
              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-blue-600" />
                  <span>Add your first client</span>
                </div>
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-purple-600" />
                  <span>Create voice agents</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-green-600" />
                  <span>Set up phone numbers</span>
                </div>
                <div className="flex items-center gap-2">
                  <Files className="h-4 w-4 text-orange-600" />
                  <span>Upload knowledge base files</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                className="flex-1 bg-black hover:bg-gray-800 text-white"
                onClick={handleGetStarted}
              >
                Get Started
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleExploreLater}
              >
                Explore Later
              </Button>
            </div>

            <p className="text-xs text-gray-500 text-center mt-4">
              You can manage your subscription anytime from the sidebar
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function AgencyDashboard() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <DashboardContent />
    </Suspense>
  );
}
