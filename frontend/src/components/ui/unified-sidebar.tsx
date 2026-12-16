"use client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Settings,
  LogOut,
  ChevronDown,
  Moon,
  Pause,
  MessageCircle,
  Youtube,
  User,
  CreditCard,
  Users,
  Crown,
  AlertTriangle,
  CheckCircle,
  Clock,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";
import { useLogout } from "@/hooks/api/useAuth";
import { useRouter, usePathname } from "next/navigation";
import { ROUTES } from "@/constants/config";
import { useState } from "react";
import {
  useSubscriptionStatus,
  useCustomerPortal,
} from "@/hooks/api/useSubscription";
import { useAgencyStats } from "@/hooks/api/useAgencyStats";

import { PlansSelectionDialog } from "@/components/plans/PlansSelectionDialog";
import { useToastContext } from "@/providers/ToastProvider";
import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useQueryClient } from "@tanstack/react-query";

export interface NavigationItem {
  id: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  path: string;
  badge?: string;
}

interface UnifiedSidebarProps {
  navigationItems: NavigationItem[];
  activeItem?: string;
  basePath: string;
  userRole?: string;
  userName?: string;
}

export function UnifiedSidebar({
  navigationItems,
  activeItem = "dashboard",
  basePath,
  userRole = "User",
  userName,
}: UnifiedSidebarProps) {
  const { state } = useAuth();
  const logoutMutation = useLogout();
  const router = useRouter();
  const pathname = usePathname();
  const { error: showError } = useToastContext();
  const { companyName, logo } = useWhitelabelSettings();

  // Subscription status for footer card
  const { data: subscriptionData, isLoading: subscriptionLoading } =
    useSubscriptionStatus();
  const isSubscribed = subscriptionData?.isSubscribed;
  const subscription = subscriptionData?.subscription;

  // Agency statistics - only fetch for agency users
  const { data: agencyStatsData, isLoading: agencyStatsLoading } =
    useAgencyStats();
  const agencyStats = agencyStatsData?.data;

  // Customer portal
  const customerPortal = useCustomerPortal();

  // Plans dialog state
  const [plansDialogOpen, setPlansDialogOpen] = useState(false);

  // Get real user data
  const user = state.user;
  const displayName = user?.email?.split("@")[0] || userName || "User";
  const displayEmail = user?.email || "user@example.com";
  const userInitial = displayName.charAt(0).toUpperCase();
  const isAdmin = user?.role === "admin";
  const isAgency = user?.role === "agency";
  const isClient = user?.role === "client";
  const isTeamMember = user?.isTeamMember === true;
  const isDeveloper = isTeamMember && user?.accessLevel === "developer";

  const handleNavigation = (item: NavigationItem) => {
    const fullPath = basePath + item.path;
    router.push(fullPath);
  };

  const handleSettingsClick = (profile?: boolean) => {
    if (isAdmin) {
      router.push(ROUTES.ADMIN + "/settings");
    } else if (isAgency) {
      router.push(
        ROUTES.AGENCY +
          (profile ? "/settings?tab=profile" : "/settings?tab=whitelabel")
      );
    } else {
      router.push(ROUTES.CLIENT + "/settings");
    }
  };
  const { dispatch } = useAuth();
  const queryClient = useQueryClient();

  const handleLogout = async () => {
    try {
      localStorage.removeItem("authToken");
      dispatch({ type: "LOGOUT" });
      queryClient.clear();
      router.push(ROUTES.LOGIN);
    } catch (error: any) {
      showError(error.message || "Failed to logout");
    }
  };

  const handleManageSubscription = async () => {
    try {
      const result = await customerPortal.mutateAsync({
        return_url: window.location.origin + basePath,
      });
      if (result?.url) {
        window.open(result.url, "_blank");
      }
    } catch (error: any) {
      // Handle specific customer portal configuration error
      if (error?.response?.data?.code === "CUSTOMER_PORTAL_NOT_CONFIGURED") {
        showError(
          "Customer portal not configured. Please contact your agency to configure the customer portal settings."
        );
      } else if (error?.response?.data?.code === "STRIPE_CONFIGURATION_ERROR") {
        showError(
          "Payment system issue. Please contact your agency to resolve payment system configuration."
        );
      } else {
        showError(
          error?.response?.data?.message ||
            error.message ||
            "Failed to open customer portal"
        );
      }
    }
  };

  const handleMyProfile = () => {
    handleSettingsClick(true);
  };

  const handleBuyPlan = () => {
    setPlansDialogOpen(true);
  };

  const handleChangePlan = () => {
    setPlansDialogOpen(true);
  };

  const formatTrialEnd = (trialEnd?: string) => {
    if (!trialEnd) return null;
    const trialDate = new Date(trialEnd);
    const now = new Date();
    const daysLeft = Math.ceil(
      (trialDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );
    return daysLeft > 0 ? `${daysLeft} days left` : "Trial expired";
  };

  const getPlanDisplay = () => {
    if (!subscription) {
      // Show Buy Plan card when no subscription
      return {
        name: "No Active Plan",
        status: "Free",
        trialInfo: null,
        action: "Buy Plan",
        actionHandler: handleBuyPlan,
        isNoSubscription: true,
      };
    }

    const status = subscription.status;
    // Only show trial info if subscription is actually in trialing status
    // Don't show "Trial expired" for active subscriptions
    const trialInfo =
      status === "trialing" ? formatTrialEnd(subscription.trial_end) : null;

    // Check if subscription is scheduled for cancellation
    const isScheduledForCancellation = subscription.cancel_at_period_end;

    // Use cancellation_effective_date if available, otherwise fall back to current_period_end
    const effectiveDate =
      subscription.cancellation_effective_date ||
      subscription.current_period_end;

    const cancelDate = effectiveDate
      ? new Date(effectiveDate).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })
      : subscription.canceled_at
      ? new Date(subscription.canceled_at).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })
      : "period end";

    // Determine status text based on subscription state
    let statusText: string;
    if (isScheduledForCancellation && status === "active") {
      statusText = `Cancels ${cancelDate}`;
    } else if (status === "canceled") {
      statusText = "Canceled";
    } else if (status === "active") {
      statusText = "Active";
    } else if (status === "trialing") {
      statusText = "Trial";
    } else {
      statusText = status;
    }

    // Check if subscription is effectively inactive (canceled and not scheduled for end-of-period)
    const isEffectivelyInactive =
      status === "canceled" && !isScheduledForCancellation;

    return {
      name: subscription.plan?.name || "Free Plan",
      status: statusText,
      trialInfo: trialInfo,
      action: isEffectivelyInactive
        ? "Buy Plan"
        : status === "canceled"
        ? "Add Payment"
        : "Manage Plan",
      actionHandler: isEffectivelyInactive
        ? handleBuyPlan
        : handleManageSubscription,
      isNoSubscription: isEffectivelyInactive,
      isScheduledForCancellation,
      cancelDate,
      cancellation_effective_date: subscription.cancellation_effective_date,
    };
  };

  const planDisplay = getPlanDisplay();

  return (
    <>
      <div className="flex h-screen w-64 flex-col bg-primary-50">
        {/* Header - Fixed at top */}
        <div className="flex-shrink-0 p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {/* Logo or Initial */}
              {logo ? (
                <img
                  src={logo}
                  alt="Company Logo"
                  className="w-8 h-8 rounded object-contain"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-primary-500 flex items-center justify-center">
                  <span className="text-on-primary text-sm font-medium">
                    {companyName ? companyName.charAt(0).toUpperCase() : "A"}
                  </span>
                </div>
              )}

              {/* Company Name or Default */}
              <h1 className="text-lg font-semibold text-gray-900">
                {userRole === "Administrator"
                  ? "Admin Panel"
                  : companyName || "My Agency"}
              </h1>
            </div>
          </div>
        </div>

        {/* Navigation - Scrollable content */}
        <nav className="flex-1 overflow-y-auto px-4 py-6 flex flex-col justify-between">
          <div className="space-y-1 mb-12">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeItem === item.id;

              return (
                <div key={item.id} className="relative">
                  {/* Active indicator bar */}
                  {isActive && (
                    <div className="absolute -left-4 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-primary-500" />
                  )}
                  <button
                    onClick={() => handleNavigation(item)}
                    className={cn(
                      "flex items-center w-full px-3 py-2.5 text-[14px] font-normal rounded-lg transition-all duration-150",
                      isActive
                        ? "text-gray-900"
                        : "text-gray-700 hover:bg-primary-100 hover:text-gray-900"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-5 w-5 mr-3",
                        isActive ? "text-primary-500" : ""
                      )}
                    />
                    <span className="font-normal">{item.label}</span>
                    {item.badge && (
                      <Badge variant="secondary" className="ml-auto text-xs">
                        {item.badge}
                      </Badge>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Usage Stats, Plan Info, and Social Icons - Scrollable with more space */}
          {/* Only show for non-admin users */}
          {!isAdmin && (
            <div className="space-y-4 mt-8">
              {/* Usage Stats - Only show for agencies with active subscriptions */}
              {isAgency && agencyStats && agencyStats.isSubscribed && (
                <div className="bg-white rounded-lg p-4 space-y-3 border border-gray-200">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary-500" />
                      Clients
                    </span>
                    <span className="font-medium text-gray-900">
                      {agencyStats.clientCount || 0} /{" "}
                      {agencyStats.maxClients || 0}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="h-2 rounded-full transition-all duration-300 bg-primary-500"
                      style={{
                        width: `${Math.min(
                          ((agencyStats.clientCount || 0) /
                            (agencyStats.maxClients || 1)) *
                            100,
                          100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Plan Status Card - Hidden for developers */}
              {isDeveloper ? null : subscriptionLoading ? (
                // Shimmer loading effect
                <div className="rounded-lg p-4 border bg-white border-gray-200 animate-pulse">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-gray-200 rounded"></div>
                      <div className="w-20 h-4 bg-gray-200 rounded"></div>
                    </div>
                  </div>
                  <div className="space-y-2 mb-3">
                    <div className="w-16 h-3 bg-gray-200 rounded"></div>
                    <div className="w-32 h-3 bg-gray-200 rounded"></div>
                  </div>
                  <div className="w-full h-8 bg-gray-200 rounded"></div>
                </div>
              ) : planDisplay ? (
                <div className="rounded-xl p-5 bg-gradient-to-br from-white to-gray-50 border border-gray-200 shadow-sm">
                  {/* Header with Plan Name and Status Badge */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      {planDisplay.isNoSubscription ? (
                        <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center">
                          <Crown className="h-4 w-4 text-primary-600" />
                        </div>
                      ) : planDisplay.isScheduledForCancellation ? (
                        <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
                          <AlertTriangle className="h-4 w-4 text-orange-600" />
                        </div>
                      ) : planDisplay.status === "Active" ? (
                        <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        </div>
                      ) : (
                        <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                          <Clock className="h-4 w-4 text-blue-600" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-gray-900 truncate">
                          {planDisplay.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-0.5">
                          {planDisplay.status === "Active" ? (
                            <Badge className="bg-green-100 text-green-700 border-green-200 text-xs px-2 py-0.5 hover:bg-green-100">
                              {planDisplay.status}
                            </Badge>
                          ) : planDisplay.isScheduledForCancellation ? (
                            <Badge className="bg-orange-100 text-orange-700 border-orange-200 text-xs px-2 py-0.5 hover:bg-orange-100">
                              Cancels {planDisplay.cancelDate}
                            </Badge>
                          ) : planDisplay.status === "Trial" ? (
                            <Badge className="bg-blue-100 text-blue-700 border-blue-200 text-xs px-2 py-0.5 hover:bg-blue-100">
                              {planDisplay.status}
                            </Badge>
                          ) : (
                            <Badge
                              variant="secondary"
                              className="text-xs px-2 py-0.5 hover:bg-gray-100"
                            >
                              {planDisplay.status}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Status Message */}
                  {(planDisplay.trialInfo ||
                    planDisplay.isScheduledForCancellation ||
                    planDisplay.isNoSubscription) && (
                    <div className="mb-4">
                      {planDisplay.trialInfo && (
                        <p className="text-xs text-blue-700 font-medium mb-1">
                          {planDisplay.trialInfo}
                        </p>
                      )}
                      {planDisplay.isScheduledForCancellation && (
                        <p className="text-xs text-orange-700 leading-relaxed">
                          Your subscription will be canceled on{" "}
                          <span className="font-semibold">
                            {planDisplay.cancelDate}
                          </span>
                        </p>
                      )}
                      {planDisplay.isNoSubscription && (
                        <p className="text-xs text-gray-600 leading-relaxed">
                          Upgrade to unlock premium features and grow your
                          business
                        </p>
                      )}
                    </div>
                  )}

                  {/* Action Buttons */}
                  {planDisplay.isNoSubscription ? (
                    <Button
                      onClick={planDisplay.actionHandler}
                      className="w-full text-sm font-medium h-9 bg-primary-500 hover:bg-primary-600 text-on-primary"
                    >
                      {planDisplay.action}
                    </Button>
                  ) : (
                    <div className="space-y-2">
                      <Button
                        onClick={planDisplay.actionHandler}
                        className="w-full text-sm font-medium h-9 bg-primary-500 hover:bg-primary-600 text-on-primary"
                      >
                        {planDisplay.action}
                      </Button>
                      <Button
                        onClick={handleChangePlan}
                        className="w-full text-sm font-medium h-9 border-gray-300 hover:bg-gray-50 text-gray-700"
                        variant="outline"
                      >
                        Change Plan
                      </Button>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Social Icons */}
              <div className="flex justify-center space-x-3 pt-2">
                <button className="p-2 transition-colors text-primary-500/60 hover:text-primary-500">
                  <Pause className="h-4 w-4" />
                </button>
                <button className="p-2 transition-colors text-primary-500/60 hover:text-primary-500">
                  <MessageCircle className="h-4 w-4" />
                </button>
                <button className="p-2 transition-colors text-primary-500/60 hover:text-primary-500">
                  <Youtube className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </nav>
        {/* User Profile Section */}
        <div className="mt-6 py-4  border-t border-gray-200">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center w-full p-2 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-on-primary text-sm font-medium mr-3 bg-primary-500">
                  {userInitial}
                </div>
                <div className="flex-1 text-left">
                  <p className="text-sm font-medium text-gray-900">
                    {displayName}
                  </p>
                  <p className="text-xs text-gray-500">{displayEmail}</p>
                </div>
                <ChevronDown className="h-4 w-4 text-gray-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {!isAdmin && (
                <DropdownMenuItem
                  onClick={handleMyProfile}
                  className="hover:bg-primary-50"
                >
                  <User className="mr-2 h-4 w-4 text-primary-500" />
                  <span>My Profile</span>
                </DropdownMenuItem>
              )}
              {isAdmin && (
                <DropdownMenuItem
                  onClick={() => handleSettingsClick(false)}
                  className="hover:bg-primary-50"
                >
                  <Settings className="mr-2 h-4 w-4 text-primary-500" />
                  <span>Settings</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogout}
                className="hover:bg-primary-50"
              >
                <LogOut className="mr-2 h-4 w-4 text-primary-500" />
                <span>Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Plans Selection Dialog */}
      <PlansSelectionDialog
        open={plansDialogOpen}
        onOpenChange={setPlansDialogOpen}
      />
    </>
  );
}
