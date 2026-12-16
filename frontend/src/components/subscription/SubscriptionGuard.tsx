"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { Loader2, AlertTriangle, CreditCard } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface SubscriptionGuardProps {
  children: React.ReactNode;
  userType: "agency" | "client";
  fallbackPath?: string;
}

export function SubscriptionGuard({
  children,
  userType,
  fallbackPath,
}: SubscriptionGuardProps) {
  const { state } = useAuth();
  const router = useRouter();
  const { data: subscriptionData, isLoading, error } = useSubscriptionStatus();

  const subscription = subscriptionData?.data;
  const isSubscribed = subscription?.isSubscribed || false;
  const subscriptionStatus = subscription?.subscription?.status;

  useEffect(() => {
    // Only check subscription for authenticated users
    if (!state.loading && state.isAuthenticated && !isLoading) {
      // If not subscribed, redirect to plans page
      if (!isSubscribed) {
        const plansPath = fallbackPath || `/${userType}/plans`;
        router.push(plansPath);
      }
    }
  }, [
    state.loading,
    state.isAuthenticated,
    isLoading,
    isSubscribed,
    userType,
    fallbackPath,
    router,
  ]);

  // Show loading while checking auth or subscription
  if (state.loading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          <span className="text-lg text-gray-600">
            Checking subscription...
          </span>
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Subscription Check Failed
            </h3>
            <p className="text-gray-600 text-center mb-4">
              Unable to verify your subscription status. Please try again.
            </p>
            <Button onClick={() => window.location.reload()}>Retry</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // If not authenticated, let the auth system handle it
  if (!state.isAuthenticated) {
    return null;
  }

  // If not subscribed, show subscription required message while redirecting
  if (!isSubscribed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CreditCard className="h-12 w-12 text-blue-500 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Subscription Required
            </h3>
            <p className="text-gray-600 text-center mb-4">
              You need an active subscription to access this area. Redirecting
              to plans...
            </p>
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm text-gray-500">Redirecting...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show warning for past due subscriptions but allow access
  if (subscriptionStatus === "past_due") {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Past Due Warning Banner */}
        <div className="bg-red-50 border-b border-red-200 p-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              <div>
                <p className="text-sm font-medium text-red-800">
                  Payment Required
                </p>
                <p className="text-xs text-red-600">
                  Your subscription payment is past due. Please update your
                  payment method.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-100"
              onClick={() => {
                // This will be implemented to open customer portal
              }}
            >
              Update Payment
            </Button>
          </div>
        </div>
        {children}
      </div>
    );
  }

  // Show trial warning for trialing subscriptions
  if (subscriptionStatus === "trialing") {
    const trialEnd = subscription?.subscription?.trial_end;
    const daysLeft = trialEnd
      ? Math.ceil(
          (new Date(trialEnd).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        )
      : 0;

    return (
      <div className="min-h-screen bg-gray-50">
        {/* Trial Warning Banner */}
        <div className="bg-yellow-50 border-b border-yellow-200 p-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CreditCard className="h-5 w-5 text-yellow-500" />
              <div>
                <p className="text-sm font-medium text-yellow-800">
                  Trial Period Active
                </p>
                <p className="text-xs text-yellow-600">
                  {daysLeft > 0
                    ? `${daysLeft} days left in your trial`
                    : "Trial ending soon"}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              className="bg-yellow-600 hover:bg-yellow-700 text-white"
              onClick={() => {
                // This will be implemented to open customer portal
              }}
            >
              Manage Subscription
            </Button>
          </div>
        </div>
        {children}
      </div>
    );
  }

  // All good - render children
  return <>{children}</>;
}
