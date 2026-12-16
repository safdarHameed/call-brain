"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  useAdminStripeAccountStatus,
  useAdminStripeConnect,
  useAdminStripeDisconnect,
} from "@/hooks/api/useAdminStripe";
import { useCheckActiveSubscriptions } from "@/hooks/api/useStripe";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import {
  CheckCircle,
  AlertTriangle,
  Loader2,
  ExternalLink,
  Settings,
  Clock,
  X,
  ChevronRight,
} from "lucide-react";
import Image from "next/image";

export function AdminStripeConnectCard() {
  const { data: statusData, isLoading } = useAdminStripeAccountStatus();
  const connectMutation = useAdminStripeConnect();
  const disconnectMutation = useAdminStripeDisconnect();
  const { success, error: showError } = useToastContext();
  const [isConnecting, setIsConnecting] = useState(false);

  const stripeStatus = statusData?.data?.data;
  const isConnected = stripeStatus?.connected || false;

  // Check active subscriptions when connected
  const {
    data: activeSubscriptionsData,
    isLoading: checkingSubscriptions,
  } = useCheckActiveSubscriptions(isConnected);

  const disconnectCheck = activeSubscriptionsData?.data?.data;
  const canDisconnect = disconnectCheck?.canDisconnect ?? true;
  const blockingSubscriptionCount =
    disconnectCheck?.blockingSubscriptionCount ?? 0;
  const disconnectBlockMessage =
    disconnectCheck?.message ||
    "Subscriptions exist for this Stripe account. Delete subscriptions from Stripe to disconnect it.";

  const handleConnect = async () => {
    try {
      setIsConnecting(true);
      const response = await connectMutation.mutateAsync();

      // Open Stripe Connect OAuth in new tab
      window.open(
        response.data.data.authorizationUrl,
        "_blank",
        "noopener,noreferrer"
      );
      setIsConnecting(false);
    } catch (err: any) {
      const errorMessage = handleApiError(
        err,
        "Failed to initiate admin Stripe connection"
      );
      showError(errorMessage);
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!canDisconnect) {
      showError(disconnectBlockMessage);
      return;
    }

    if (
      window.confirm(
        "Are you sure you want to disconnect the admin Stripe account? This will affect platform-wide payment processing."
      )
    ) {
      try {
        await disconnectMutation.mutateAsync();
        success("Admin Stripe account disconnected successfully");
      } catch (err: any) {
        const errorMessage = handleApiError(
          err,
          "Failed to disconnect admin Stripe account"
        );
        showError(errorMessage);
      }
    }
  };

  const getStatusIcon = () => {
    if (isLoading) {
      return <Loader2 className="h-4 w-4 animate-spin text-gray-400" />;
    }

    if (!isConnected) {
      return (
        <div className="w-4 h-4 rounded-full border-2 border-gray-300 bg-white"></div>
      );
    }

    switch (stripeStatus?.status) {
      case "enabled":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "pending":
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case "restricted":
        return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      case "rejected":
        return <X className="h-4 w-4 text-red-500" />;
      default:
        return (
          <div className="w-4 h-4 rounded-full border-2 border-gray-300 bg-white"></div>
        );
    }
  };

  const getToggleSwitch = () => {
    if (isLoading) {
      return (
        <div className="relative inline-flex h-6 w-11 items-center rounded-full bg-gray-200 opacity-50">
          <div className="inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition-transform"></div>
        </div>
      );
    }

    return (
      <button
        onClick={isConnected ? handleDisconnect : handleConnect}
        disabled={
          isConnecting ||
          connectMutation.isPending ||
          disconnectMutation.isPending ||
          checkingSubscriptions ||
          !canDisconnect
        }
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 ${
          isConnected
            ? !canDisconnect
              ? "bg-gray-400"
              : "bg-green-500"
            : "bg-gray-200"
        } ${
          isConnecting ||
          connectMutation.isPending ||
          disconnectMutation.isPending ||
          checkingSubscriptions ||
          !canDisconnect
            ? "opacity-50 cursor-not-allowed"
            : "cursor-pointer"
        }`}
        title={
          !canDisconnect
            ? "Cannot disconnect while subscriptions are still active"
            : isConnected
            ? "Disconnect Stripe account"
            : "Connect Stripe account"
        }
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition-transform ${
            isConnected ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    );
  };

  const getStatusText = () => {
    if (isLoading) return "Loading...";
    if (!isConnected) return "Not connected";

    switch (stripeStatus?.status) {
      case "enabled":
        return "Connected";
      case "pending":
        return "Pending verification";
      case "restricted":
        return "Restricted";
      case "rejected":
        return "Rejected";
      default:
        return "Connected";
    }
  };

  const getStatusColor = () => {
    if (isLoading || !isConnected) return "text-gray-500";

    switch (stripeStatus?.status) {
      case "enabled":
        return "text-green-600";
      case "pending":
        return "text-yellow-600";
      case "restricted":
        return "text-orange-600";
      case "rejected":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          {/* Stripe Logo */}
          <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
            <Image
              src="/stripe.jpeg"
              alt="Stripe"
              width={24}
              height={24}
              className="rounded"
            />
          </div>

          {/* Title and Description */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Stripe</h3>
            <p className="text-sm text-gray-500">
              Global payment gateway with APIs
            </p>
          </div>
        </div>

        {/* Toggle Switch */}
        <div className="flex items-center gap-3">{getToggleSwitch()}</div>
      </div>

      {/* Status Row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {getStatusIcon()}
          <span className={`text-sm font-medium ${getStatusColor()}`}>
            {getStatusText()}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {isConnected && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  window.open("https://dashboard.stripe.com", "_blank")
                }
                className="text-gray-600 hover:text-gray-900"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
              {/* <Button
                variant="ghost"
                size="sm"
                className="text-gray-600 hover:text-gray-900"
              >
                <Settings className="h-4 w-4" />
              </Button> */}
            </>
          )}
          {!isConnected && !isLoading && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleConnect}
              disabled={isConnecting || connectMutation.isPending}
              className="text-purple-600 hover:text-purple-700 hover:bg-purple-50"
            >
              {isConnecting || connectMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Configure
                  <ChevronRight className="h-4 w-4 ml-1" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Requirements Alert */}
      {isConnected &&
        stripeStatus &&
        stripeStatus.requirements.currently_due.length > 0 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-yellow-800">
                  Action Required
                </p>
                <p className="text-xs text-yellow-700 mt-1">
                  Complete your admin Stripe account setup to enable platform
                  payment processing.
                </p>
              </div>
            </div>
          </div>
        )}

      {/* Connection Details (when connected) */}
      {isConnected && stripeStatus && stripeStatus.status === "enabled" && (
        <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-start gap-2">
            <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-800">
                Admin Payment Processing Active
              </p>
              <p className="text-xs text-green-700 mt-1">
                Platform Stripe account is fully configured and ready to process
                payments.
              </p>
              {stripeStatus.accountId && (
                <p className="text-xs text-green-600 mt-1 font-mono">
                  Admin Account: {stripeStatus.accountId}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {!canDisconnect && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-800">
                Cannot disconnect Stripe
              </p>
              <p className="text-xs text-red-700 mt-1">{disconnectBlockMessage}</p>
              {blockingSubscriptionCount > 0 && (
                <div className="mt-2 text-xs text-red-700 space-y-1">
                  <p className="font-medium">
                    Blocking subscriptions: {blockingSubscriptionCount}
                  </p>
                  {disconnectCheck?.blockingByStatus &&
                    Object.entries(disconnectCheck.blockingByStatus).map(
                      ([status, count]) => (
                        <p key={status}>• {status}: {count}</p>
                      )
                    )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
