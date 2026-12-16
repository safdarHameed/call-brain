"use client";

import { useState } from "react";
import {
  usePublicAgencyPlans,
  useClientPlansByAgency,
} from "@/hooks/api/usePublicPlans";
import { useClientAgencyInfo } from "@/hooks/api/useClientAgencyInfo";
import {
  useCreateCheckoutSession,
  useSubscriptionStatus,
  useChangeAgencyPlan,
  useChangeClientPlan,
} from "@/hooks/api/useSubscription";
import { useToastContext } from "@/providers/ToastProvider";
import {
  handleApiError,
  isResourceLimitError,
  getResourceLimitErrorDetails,
} from "@/utils/errorHandler";
import { useAuth } from "@/contexts/AuthContext";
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
  Shield,
  Clock,
  Check,
  Loader2,
  Star,
  CreditCard,
  AlertCircle,
  X,
} from "lucide-react";
import { AgencyPlan, ClientPlan } from "@/types/plans";
import { useAgencyStats } from "@/hooks/api/useAgencyStats";
import { ResourceLimitErrorDialog } from "./ResourceLimitErrorDialog";

interface PlansSelectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PlansSelectionDialog({
  open,
  onOpenChange,
}: PlansSelectionDialogProps) {
  const { state } = useAuth();
  const { data: subscriptionData, isLoading: subscriptionLoading } =
    useSubscriptionStatus();
  const createCheckoutMutation = useCreateCheckoutSession();
  const changeAgencyPlanMutation = useChangeAgencyPlan();
  const changeClientPlanMutation = useChangeClientPlan();
  const { success, error: showError } = useToastContext();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [billingInterval] = useState<"month">("month");
  const [resourceLimitError, setResourceLimitError] = useState<any>(null);
  const [resourceErrorDialogOpen, setResourceErrorDialogOpen] = useState(false);

  const isClient = state.user?.role === "client";
  const isAgency = state.user?.role === "agency";

  // Get plans based on user role
  const { data: agencyPlansData, isLoading: agencyPlansLoading } =
    usePublicAgencyPlans();
  const { data: clientAgencyInfo } = useClientAgencyInfo({
    enabled: isClient, // Only call this hook if user is a client
  });
  const { data: clientPlansData, isLoading: clientPlansLoading } =
    useClientPlansByAgency(clientAgencyInfo?.data?.agency?.id || "", {
      enabled: isClient && !!clientAgencyInfo?.data?.agency?.id, // Only call if client and agency ID exists
    });

  // Use appropriate plans based on user role
  const plans = isClient ? clientPlansData || [] : agencyPlansData || [];
  const isLoading = isClient ? clientPlansLoading : agencyPlansLoading;

  // Get current client count for downgrade checks (only for agencies)
  const { data: agencyStatsData } = useAgencyStats();
  const currentClientCount = agencyStatsData?.data?.clientCount || 0;

  // Check if plan change would be a downgrade (for agencies)
  const isDowngrade = (plan: AgencyPlan | ClientPlan) => {
    if (!subscriptionData?.isSubscribed || !isAgency) return false;

    const currentPlan = subscriptionData.subscription?.plan;
    if (!currentPlan) return false;

    // Type guard to check if it's an agency plan
    if ("max_clients" in currentPlan.limits && "max_clients" in plan.limits) {
      const currentMaxClients = currentPlan.limits.max_clients;
      const newMaxClients = plan.limits.max_clients;
      
      // If current is unlimited (-1), any finite plan is a downgrade
      if (currentMaxClients === -1 && newMaxClients !== -1) return true;
      // If new is unlimited (-1), it's never a downgrade
      if (newMaxClients === -1) return false;
      // Both are finite, compare normally
      return (newMaxClients || 0) < (currentMaxClients || 0);
    }

    return false;
  };

  // Check if downgrade would exceed client limit (for agencies)
  const wouldExceedLimit = (plan: AgencyPlan | ClientPlan) => {
    if (!isAgency) return false;

    // Type guard to check if it's an agency plan
    if ("max_clients" in plan.limits) {
      const newMaxClients = plan.limits.max_clients;
      // Unlimited (-1) never exceeds limit
      if (newMaxClients === -1) return false;
      return currentClientCount > (newMaxClients || 0);
    }

    return false;
  };

  // Type guard to check if plan is AgencyPlan
  const isAgencyPlan = (plan: AgencyPlan | ClientPlan): plan is AgencyPlan => {
    return "max_clients" in plan.limits;
  };

  // Type guard to check if plan is ClientPlan
  const isClientPlan = (plan: AgencyPlan | ClientPlan): plan is ClientPlan => {
    return "voice_agents" in plan.limits;
  };

  const handleSelectPlan = async (
    planId: string,
    plan: AgencyPlan | ClientPlan
  ) => {
    try {
      // STEP 1: Check if user has existing subscription
      if (subscriptionData?.isSubscribed) {
        const currentSubscription = subscriptionData.subscription;

        // Check if selecting same plan
        if (currentSubscription && currentSubscription.plan?.id === planId) {
          showError(
            "You already have an active subscription to this plan. Use 'Manage Plan' in the sidebar to make changes."
          );
          return;
        }

        // Different plan selected - use plan change API
        const confirmed = window.confirm(
          `Change your plan from "${
            currentSubscription?.plan?.name || "Unknown"
          }" to "${plan.name}"?\n\n` +
            `This will:\n` +
            `• Update your plan immediately\n` +
            `• Apply prorated billing for fair charges\n` +
            `• Update your limits instantly\n\n` +
            `Click OK to proceed with the plan change.`
        );

        if (confirmed) {
          // Check for downgrade scenarios (only for agencies)
          if (isAgency && isDowngrade(plan)) {
            if (wouldExceedLimit(plan)) {
              const removeClients =
                "max_clients" in plan.limits
                  ? currentClientCount - (plan.limits.max_clients || 0)
                  : 0;
              const downgradeConfirmed = window.confirm(
                `⚠️ Downgrade Warning\n\n` +
                  `You currently have ${currentClientCount} active clients, but the "${
                    plan.name
                  }" plan only allows ${
                    "max_clients" in plan.limits ? plan.limits.max_clients : 0
                  } clients.\n\n` +
                  `To downgrade to this plan, you need to remove ${removeClients} client(s) first.\n\n` +
                  `Please go to your Clients page and remove some clients before attempting this downgrade.\n\n` +
                  `Click OK to close this dialog.`
              );
              return;
            } else {
              const currentMaxClients =
                "max_clients" in (currentSubscription?.plan?.limits || {})
                  ? currentSubscription.plan.limits.max_clients || 0
                  : 0;
              const newMaxClients =
                "max_clients" in plan.limits ? plan.limits.max_clients || 0 : 0;

              const downgradeConfirmed = window.confirm(
                `⚠️ Downgrade Confirmation\n\n` +
                  `You're about to downgrade from "${currentSubscription?.plan?.name}" to "${plan.name}".\n\n` +
                  `This will:\n` +
                  `• Reduce your client limit from ${currentMaxClients} to ${newMaxClients}\n` +
                  `• Apply prorated billing (you may receive a refund)\n` +
                  `• Take effect immediately\n\n` +
                  `Click OK to proceed with the downgrade.`
              );
              if (!downgradeConfirmed) return;
            }
          }

          // Proceed with plan change
          setSelectedPlanId(planId);

          if (isAgency) {
            await changeAgencyPlanMutation.mutateAsync({
              plan_id: planId,
              interval: billingInterval,
            });
          } else {
            await changeClientPlanMutation.mutateAsync({
              plan_id: planId,
              interval: billingInterval,
            });
          }

          success("Plan changed successfully!");
          onOpenChange(false);
        }
      } else {
        // No existing subscription - create new one
        await handleNewSubscription(planId, plan);
      }
    } catch (error: any) {
      // Check if it's a resource limit error (both old and new formats)
      if (isResourceLimitError(error)) {
        const errorDetails = getResourceLimitErrorDetails(error);
        setResourceLimitError(errorDetails);
        setResourceErrorDialogOpen(true);
      } else {
        const errorMessage = handleApiError(error, "Failed to change plan");
        showError(errorMessage);
      }
    }
  };

  const handleRetryPlanChange = () => {
    // This will be called when user clicks "Try Again" after reducing resources
    // The dialog will close and user can try changing plan again
    setResourceLimitError(null);
    setResourceErrorDialogOpen(false);
  };

  const handleNewSubscription = async (
    planId: string,
    plan: AgencyPlan | ClientPlan
  ) => {
    // Check if plan has pricing for selected interval
    const hasPrice = plan.prices?.some((p) => p.interval === billingInterval);
    if (!hasPrice) {
      showError(
        `This plan doesn't have ${
          billingInterval === "month" ? "monthly" : "yearly"
        } pricing available.`
      );
      return;
    }

    // Check if downgrade would exceed client limit (for agencies)
    // Skip check if plan has unlimited clients (-1)
    if (
      isAgency &&
      isAgencyPlan(plan) &&
      plan.limits.max_clients !== -1 &&
      currentClientCount > plan.limits.max_clients
    ) {
      showError(
        `You currently have ${currentClientCount} active clients, but the ${plan.name} plan only allows ${plan.limits.max_clients} clients. Please delete some clients before subscribing to this plan.`
      );
      return;
    }

    setSelectedPlanId(planId);

    const checkoutData = {
      plan_id: planId,
      plan_type: isClient ? ("client_plan" as const) : ("agency_plan" as const),
      billing_interval: billingInterval,
      success_url: `${window.location.origin}${
        isClient ? "/client" : "/agency"
      }?subscription=success`,
      cancel_url: `${window.location.origin}${
        isClient ? "/client" : "/agency"
      }`,
    };

    try {
      const response = await createCheckoutMutation.mutateAsync(checkoutData);

      // Close dialog and redirect to Stripe Checkout
      onOpenChange(false);
      window.location.href = response.url;
    } catch (error: any) {
      // Check if it's a resource limit error for new subscription
      if (isResourceLimitError(error)) {
        const errorDetails = getResourceLimitErrorDetails(error);
        setResourceLimitError(errorDetails);
        setResourceErrorDialogOpen(true);
      } else {
        // Re-throw the error to be handled by the outer catch block
        throw error;
      }
    }
  };

  const formatPrice = (plan: AgencyPlan | ClientPlan) => {
    if (!plan.prices || plan.prices.length === 0) {
      return "Contact Sales";
    }

    const price = plan.prices.find((p) => p.interval === "month");
    if (!price) {
      return "Contact Sales";
    }

    return `$${(price.amount / 100).toFixed(0)}`;
  };

  const getPriceInterval = (plan: AgencyPlan | ClientPlan) => {
    return "per month";
  };

  const isPlanAvailable = (plan: AgencyPlan | ClientPlan) => {
    return plan.prices?.some((p) => p.interval === "month") || false;
  };

  const getPlanButtonState = (plan: AgencyPlan | ClientPlan) => {
    // Check if user has subscription
    if (subscriptionData?.isSubscribed) {
      const currentPlan = subscriptionData.subscription?.plan;

      if (currentPlan?.id === plan._id) {
        return {
          text: "Current Plan",
          disabled: true,
          variant: "secondary" as const,
          icon: <Check className="h-4 w-4 mr-2" />,
        };
      } else {
        // Check for downgrade scenarios (only for agencies)
        if (isAgency && isDowngrade(plan)) {
          if (wouldExceedLimit(plan)) {
            return {
              text: "Remove Clients First",
              disabled: true,
              variant: "secondary" as const,
              icon: <AlertCircle className="h-4 w-4 mr-2" />,
            };
          } else {
            return {
              text: "Downgrade Plan",
              disabled: false,
              variant: "default" as const,
              icon: <AlertCircle className="h-4 w-4 mr-2" />,
            };
          }
        } else {
          // Upgrade or same tier plan
          return {
            text: "Change to This Plan",
            disabled: false,
            variant: "default" as const,
            icon: <CreditCard className="h-4 w-4 mr-2" />,
          };
        }
      }
    }

    // No subscription - check if re-subscription would exceed client limit (for agencies)
    // Skip check if plan has unlimited clients (-1)
    if (
      isAgency &&
      isAgencyPlan(plan) &&
      plan.limits.max_clients !== -1 &&
      currentClientCount > plan.limits.max_clients
    ) {
      return {
        text: "Remove Clients First",
        disabled: true,
        variant: "secondary" as const,
        icon: <AlertCircle className="h-4 w-4 mr-2" />,
      };
    }

    // No subscription - allow new subscription
    return {
      text: plan.trial_days > 0 ? "Start Free Trial" : "Subscribe Now",
      disabled: false,
      variant: "default" as const,
      icon: <CreditCard className="h-4 w-4 mr-2" />,
    };
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-center">
          <DialogTitle className="text-2xl font-bold text-center">
            Choose Your Plan
          </DialogTitle>
          <DialogDescription className="mt-2 text-center">
            {isClient
              ? "Select the perfect plan for your organization. Start with a free trial and upgrade anytime."
              : "Select the perfect plan for your agency. Start with a free trial and upgrade anytime."}
          </DialogDescription>

          {/* Current Subscription Alert */}
          {subscriptionData?.isSubscribed && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-blue-600" />
                <span className="text-blue-800 font-medium text-sm">
                  You currently have an active "
                  {subscriptionData.subscription?.plan?.name || "subscription"}"
                  plan.
                </span>
              </div>
              <p className="text-blue-700 text-xs mt-1">
                You can upgrade or downgrade your plan instantly. Changes will
                apply immediately with prorated billing.
              </p>
            </div>
          )}
        </DialogHeader>

        <div className="flex-1">
          {/* Plans Grid */}
          {isLoading || subscriptionLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
                <span className="text-lg text-gray-600">Loading plans...</span>
              </div>
            </div>
          ) : plans.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {plans.map((plan) => {
                const buttonState = getPlanButtonState(plan);
                const isCurrentPlan =
                  subscriptionData?.isSubscribed &&
                  subscriptionData.subscription?.plan?.id === plan._id;
                const hasSubscriptionButNotThis =
                  subscriptionData?.isSubscribed && !isCurrentPlan;

                return (
                  <div
                    key={plan._id}
                    className={`relative rounded-lg border-2 p-6 transition-all ${
                      isCurrentPlan
                        ? "border-primary-500 bg-primary-50"
                        : hasSubscriptionButNotThis
                        ? "border-gray-200 bg-white hover:border-gray-300"
                        : "border-gray-200 bg-white hover:border-gray-300"
                    }`}
                  >
                    {/* Plan Header */}
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                        <Shield className="h-5 w-5 text-primary-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {plan.name}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {plan.description}
                        </p>
                      </div>
                    </div>

                    {/* Price */}
                    <div className="mb-4">
                      <div className="text-3xl font-bold text-gray-900">
                        {formatPrice(plan)}
                      </div>
                      <div className="text-sm text-gray-600">
                        {getPriceInterval(plan)}
                      </div>
                    </div>

                    {/* Limits */}
                    <div className="mb-6 space-y-2">
                      {isAgency && isAgencyPlan(plan) && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Maximum Clients</span>
                          <span className="font-medium text-gray-900">
                            {plan.limits.max_clients === -1 ? "Unlimited" : plan.limits.max_clients}
                          </span>
                        </div>
                      )}
                      {isClient && isClientPlan(plan) && (
                        <>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Voice Agents</span>
                            <span className="font-medium text-gray-900">
                              {plan.limits.voice_agents}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Phone Numbers</span>
                            <span className="font-medium text-gray-900">
                              {plan.limits.phone_numbers}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">
                              Knowledge Bases
                            </span>
                            <span className="font-medium text-gray-900">
                              {plan.limits.knowledge_bases}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Functions</span>
                            <span className="font-medium text-gray-900">
                              {plan.limits.functions}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Files</span>
                            <span className="font-medium text-gray-900">
                              {plan.limits.files}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">
                              Monthly Minutes
                            </span>
                            <span className="font-medium text-gray-900">
                              {plan.limits.monthly_minutes}
                            </span>
                          </div>
                          {/* Addon Minutes Pricing */}
                          {plan.addon_credit_pricing && (
                            <div className="mt-3 pt-3 border-t border-gray-200">
                              <div className="text-xs text-gray-500 mb-1">
                                Addon Minutes
                              </div>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-600">
                                  Price per Minute
                                </span>
                                <span className="font-medium text-gray-900">
                                  $
                                  {(
                                    (plan.addon_credit_pricing
                                      .price_per_minute || 0) / 100
                                  ).toFixed(2)}
                                </span>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Trial Info */}
                    {plan.trial_days > 0 && (
                      <div className="mb-4 flex items-center gap-2 text-sm text-blue-600">
                        <Clock className="h-4 w-4" />
                        <span>{plan.trial_days} days free trial</span>
                      </div>
                    )}

                    {/* Action Button */}
                    <Button
                      onClick={() => handleSelectPlan(plan._id, plan)}
                      disabled={buttonState.disabled}
                      className={`w-full ${
                        buttonState.variant === "secondary"
                          ? "bg-gray-100 text-gray-500"
                          : ""
                      }`}
                      variant={buttonState.variant}
                    >
                      {buttonState.icon}
                      {buttonState.text}
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Shield className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No Plans Available
              </h3>
              <p className="text-gray-600">
                {isClient
                  ? "No client plans are currently available from your agency."
                  : "No agency plans are currently available."}
              </p>
            </div>
          )}
        </div>
      </DialogContent>

      {/* Resource Limit Error Dialog */}
      <ResourceLimitErrorDialog
        open={resourceErrorDialogOpen}
        onOpenChange={setResourceErrorDialogOpen}
        error={resourceLimitError}
        onRetry={handleRetryPlanChange}
      />
    </Dialog>
  );
}
