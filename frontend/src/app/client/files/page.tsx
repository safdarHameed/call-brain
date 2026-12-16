"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ROUTES } from "@/constants/config";
import { UnifiedSidebar } from "@/components/ui/unified-sidebar";
import { ContentArea } from "@/components/ui/content-area";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { FilesList } from "@/components/files/FilesList";
import { UploadFileDialog } from "@/components/files/UploadFileDialog";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { PlansSelectionDialog } from "@/components/plans/PlansSelectionDialog";
import { useFilteredClientNavigation } from "@/hooks/useFilteredNavigation";

export default function ClientFilesPage() {
  const { state } = useAuth();
  const router = useRouter();
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const filteredNavigationItems = useFilteredClientNavigation();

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

  const handleUploadFile = () => {
    setUploadDialogOpen(true);
  };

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

  return (
    <div className="flex h-screen bg-gradient-to-br from-primary-50 via-white to-primary-50/30">
      <UnifiedSidebar
        navigationItems={filteredNavigationItems}
        activeItem="files"
        basePath={ROUTES.CLIENT}
        userRole="Client User"
      />
      <ContentArea>
        <div className="space-y-6 p-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Files</h1>
              <p className="text-gray-600 mt-2">
                Upload and manage files for your AI knowledge bases
              </p>
            </div>
           
              <Button onClick={subscription ? handleUploadFile : handleBuyPlan}>
                <Plus className="h-4 w-4 mr-2" />
                Upload File
              </Button>
           
          </div>

          <FilesList onUploadFile={handleUploadFile} />

          <UploadFileDialog
            open={uploadDialogOpen}
            onOpenChange={setUploadDialogOpen}
          />
          <PlansSelectionDialog
            open={plansDialogOpen}
            onOpenChange={setPlansDialogOpen}
          />
        </div>
      </ContentArea>
    </div>
  );
}
