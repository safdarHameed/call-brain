"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  useStripeAccountStatus,
  useStripeConnect,
  useStripeDisconnect,
  useCheckActiveSubscriptions,
} from "@/hooks/api/useStripe";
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

interface StripeConnectCardProps {
  isAdmin?: boolean;
}

export function StripeConnectCard({ isAdmin = false }: StripeConnectCardProps) {
  const { data: statusData, isLoading } = useStripeAccountStatus();
  const connectMutation = useStripeConnect();
  const disconnectMutation = useStripeDisconnect();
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
        "Failed to initiate Stripe connection"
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
        "Are you sure you want to disconnect your Stripe account? This will disable payment processing."
      )
    ) {
      try {
        await disconnectMutation.mutateAsync();
        success("Stripe account disconnected successfully");
      } catch (err: any) {
        const errorMessage = handleApiError(
          err,
          "Failed to disconnect Stripe account"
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
    <div className="space-y-4">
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
        </div>
      </div>
         {/* Caution Message */}
<div className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 border border-red-300 p-3 text-sm text-red-700">
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className="h-4 w-4 text-red-600"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={2}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 9v2m0 4h.01M4.93 4.93l14.14 14.14M12 2a10 10 0 100 20 10 10 0 000-20z"
    />
  </svg>
  <span>
    <strong>Caution:</strong> Stripe can only be connected once. Make sure you
    connect the correct account.
  </span>
</div>

      {/* Connect/Disconnect Button */}
      <div className="flex justify-start">
        {!isConnected && !isLoading && (
          <Button
            onClick={handleConnect}
            disabled={isConnecting || connectMutation.isPending}
            className="bg-primary-500 hover:bg-primary-600 text-on-primary"
          >
            {isConnecting || connectMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Connecting...
              </>
            ) : (
              <>
                Connect Stripe
                <ChevronRight className="h-4 w-4 ml-2" />
              </>
            )}
          </Button>
        )}

        {isConnected && (
          <Button
            variant="destructive"
            onClick={handleDisconnect}
            disabled={
              disconnectMutation.isPending ||
              checkingSubscriptions ||
              !canDisconnect
            }
            className={`${
              !canDisconnect
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-red-600 hover:bg-red-700"
            } text-white`}
            title={
              !canDisconnect
                ? "Cannot disconnect while subscriptions are still active"
                : "Disconnect Stripe account"
            }
          >
            {disconnectMutation.isPending || checkingSubscriptions ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                {checkingSubscriptions ? "Checking..." : "Disconnecting..."}
              </>
            ) : (
              "Disconnect"
            )}
          </Button>
        )}
      </div>

      {/* Requirements Alert */}
      {isConnected &&
        stripeStatus &&
        stripeStatus.requirements.currently_due.length > 0 && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-yellow-800">
                  Action Required
                </p>
                <p className="text-xs text-yellow-700 mt-1">
                  Complete your Stripe account setup to enable full payment
                  processing.
                </p>
              </div>
            </div>
          </div>
        )}

      {/* Connection Details (when connected) */}
      {isConnected && stripeStatus && stripeStatus.status === "enabled" && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-start gap-2">
            <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-800">
                Payment Processing Active
              </p>
              <p className="text-xs text-green-700 mt-1">
                Your Stripe account is fully configured and ready to process
                payments.
              </p>
              {stripeStatus.accountId && (
                <p className="text-xs text-green-600 mt-1 font-mono">
                  Account: {stripeStatus.accountId}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {!canDisconnect && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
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
