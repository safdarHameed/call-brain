"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ROUTES } from "@/constants/config";
import { AgencyLayout } from "@/components/layouts/AgencyLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CreditCard } from "lucide-react";
import { VideoGuideButton } from "@/components/common/VideoGuideButton";

export default function AgencyPlansPage() {
  const { state } = useAuth();
  const router = useRouter();

  const isTeamMember = state.user?.isTeamMember === true;
  const isDeveloper = isTeamMember && state.user?.accessLevel === "developer";

  useEffect(() => {
    if (!state.loading && !state.isAuthenticated) {
      router.push(ROUTES.LOGIN);
    } else if (state.user && state.user.role !== "agency") {
      // Redirect non-agency users
      switch (state.user.role) {
        case "admin":
          router.push(ROUTES.ADMIN);
          break;
        case "client":
          router.push(ROUTES.CLIENT);
          break;
        default:
          router.push(ROUTES.LOGIN);
      }
    } else if (isDeveloper) {
      // Developers cannot access plans page
      router.push(ROUTES.AGENCY);
    }
  }, [state, router, isDeveloper]);

  const handleGoToDashboard = () => {
    router.push("/agency");
  };

  if (state.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-lg text-gray-600">Loading...</span>
        </div>
      </div>
    );
  }

  if (!state.isAuthenticated || state.user?.role !== "agency") {
    return null; // Will redirect
  }

  return (
    <AgencyLayout activeItem="dashboard">
      <div className="flex items-center justify-center min-h-[600px]">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 bg-black/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CreditCard className="h-8 w-8 text-black" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Plans Now Available in Sidebar
            </h2>
            <div className="mb-4 flex justify-center">
              <VideoGuideButton guideTitle="Pricing Plans" variant="outline" />
            </div>
            <p className="text-gray-600 mb-6">
              Plan selection has been moved to a convenient popup. Click "Buy
              Plan" in the sidebar to view and select your agency plan.
            </p>
                      <Button
              onClick={handleGoToDashboard}
              className="w-full bg-black hover:bg-gray-800 text-white"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Go to Dashboard
                      </Button>
            <p className="text-xs text-gray-500 mt-4">
              You'll find the "Buy Plan" button in the sidebar under your usage
              statistics.
            </p>
          </CardContent>
        </Card>
      </div>
    </AgencyLayout>
  );
}
