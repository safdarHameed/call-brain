"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useChangePassword } from "@/hooks/api/useAuth";
import {
  useSubscriptionStatus,
  useCustomerPortal,
} from "@/hooks/api/useSubscription";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToastContext } from "@/providers/ToastProvider";
import {
  CreditCard,
  Lock,
  User,
  Mail,
  CheckCircle,
  AlertTriangle,
  Clock,
  Crown,
} from "lucide-react";
import { PlansSelectionDialog } from "@/components/plans/PlansSelectionDialog";

interface ChangePasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function ChangePasswordDialog({
  open,
  onOpenChange,
}: ChangePasswordDialogProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const changePassword = useChangePassword();
  const { success, error: showError } = useToastContext();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      showError("New passwords don't match");
      return;
    }

    if (newPassword.length < 6) {
      showError("Password must be at least 6 characters long");
      return;
    }

    setIsLoading(true);
    try {
      await changePassword.mutateAsync({
        currentPassword,
        newPassword,
      });

      success(
        "Password changed successfully. You will be logged out from all devices."
      );

      // Clear form and close dialog
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onOpenChange(false);

      // Logout user after successful password change
      setTimeout(() => {
        localStorage.removeItem("authToken");
        window.location.href = "/login";
      }, 1500);
    } catch (error: any) {
      showError(
        error?.response?.data?.error?.message || "Failed to change password"
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current-password">Current Password</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-password">New Password</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm New Password</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="bg-primary-500 hover:bg-primary-600"
            >
              {isLoading ? "Changing..." : "Change Password"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ProfileSettings() {
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [plansDialogOpen, setPlansDialogOpen] = useState(false);
  const { state } = useAuth();
  const { data: subscriptionData } = useSubscriptionStatus();
  const customerPortal = useCustomerPortal();
  const { success, error: showError } = useToastContext();

  const user = state.user;
  const isTeamMember = user?.isTeamMember === true;
  const isDeveloper = isTeamMember && user?.accessLevel === "developer";

  const handleManageSubscription = async () => {
    try {
      const result = await customerPortal.mutateAsync({
        return_url: window.location.origin,
      });

      if (result?.data?.url) {
        window.open(result.data.url, "_blank");
      } else if (result?.url) {
        window.open(result.url, "_blank");
      }
    } catch (error: any) {
      if (error?.response?.data?.code === "CUSTOMER_PORTAL_NOT_CONFIGURED") {
        showError(
          "Customer portal not configured. Please contact your agency."
        );
      } else {
        showError("Failed to open customer portal");
      }
    }
  };

  const handleBuyPlan = () => {
    setPlansDialogOpen(true);
  };

  return (
    <div className="max-w-2xl space-y-8">
      {/* Basic Information Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <User className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Basic Information</h2>
        </div>

        <div className="space-y-4">
          {/* Name Field */}
          <div className="flex items-center justify-between py-4">
            <div className="flex-1">
              <Label className="text-sm font-medium text-gray-700">Name</Label>
            </div>
            <div className="flex-1">
              <Input
                value={user?.email?.split("@")[0] || "User"}
                className="bg-gray-50"
                readOnly
              />
            </div>
          </div>

          {/* Email Field */}
          <div className="flex items-center justify-between py-4">
            <div className="flex-1">
              <Label className="text-sm font-medium text-gray-700">Email</Label>
            </div>
            <div className="flex-1">
              <Input
                value={user?.email || ""}
                className="bg-gray-50"
                readOnly
              />
            </div>
          </div>
        </div>
      </div>

      {/* Security Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <Lock className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Security</h2>
        </div>

        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <Label className="text-sm font-medium text-gray-700">
              Password
            </Label>
          </div>
          <div className="flex-1 flex justify-end">
            <Button
              onClick={() => setChangePasswordOpen(true)}
              className="bg-primary-500 hover:bg-primary-600"
            >
              Change Password
            </Button>
          </div>
        </div>
      </div>

      {/* Current Plan Section - Hidden for developers */}
      {!isDeveloper && (
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b">
          <CreditCard className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-medium">Current Plan</h2>
        </div>

        {subscriptionData?.subscription ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between py-4">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900">
                    {subscriptionData.subscription.plan?.name || "Free Plan"}
                  </span>
                  {(() => {
                    const subscription = subscriptionData.subscription;
                    const isScheduledForCancellation =
                      subscription.cancel_at_period_end;
                    const status = subscription.status;

                    // Use same logic as sidebar
                    const effectiveDate =
                      subscription.cancellation_effective_date ||
                      subscription.current_period_end;

                    const cancelDate = effectiveDate
                      ? new Date(effectiveDate).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : subscription.canceled_at
                      ? new Date(subscription.canceled_at).toLocaleDateString(
                          "en-US",
                          {
                            month: "short",
                            day: "numeric",
                          }
                        )
                      : "period end";

                    // Determine status badge - prioritize cancellation over active status
                    if (isScheduledForCancellation && status === "active") {
                      return (
                        <Badge className="bg-orange-100 text-orange-700 border-orange-200 text-xs px-2 py-0.5 hover:bg-orange-100">
                          Cancels {cancelDate}
                        </Badge>
                      );
                    } else if (status === "active") {
                      return (
                        <Badge className="bg-green-100 text-green-700 border-green-200 text-xs px-2 py-0.5 hover:bg-green-100">
                          Active
                        </Badge>
                      );
                    } else if (status === "trialing") {
                      return (
                        <Badge className="bg-blue-100 text-blue-700 border-blue-200 text-xs px-2 py-0.5 hover:bg-blue-100">
                          Trial
                        </Badge>
                      );
                    } else if (status === "canceled") {
                      return (
                        <Badge
                          variant="secondary"
                          className="text-xs px-2 py-0.5 hover:bg-gray-100"
                        >
                          Canceled
                        </Badge>
                      );
                    } else {
                      return (
                        <Badge
                          variant="secondary"
                          className="text-xs px-2 py-0.5 hover:bg-gray-100"
                        >
                          {status}
                        </Badge>
                      );
                    }
                  })()}
                </div>
                <p className="text-xs text-gray-600">
                  Status: {subscriptionData.subscription.status}
                </p>
                {subscriptionData.subscription.current_period_end && (
                  <p className="text-xs text-gray-600">
                    Next billing:{" "}
                    <span className="font-medium text-gray-900">
                      {new Date(
                        subscriptionData.subscription.current_period_end
                      ).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </p>
                )}
                {subscriptionData.subscription.cancel_at_period_end && (
                  <p className="text-xs text-orange-700">
                    Your subscription will be canceled on{" "}
                    <span className="font-semibold">
                      {subscriptionData.subscription.cancellation_effective_date
                        ? new Date(
                            subscriptionData.subscription.cancellation_effective_date
                          ).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })
                        : subscriptionData.subscription.current_period_end
                        ? new Date(
                            subscriptionData.subscription.current_period_end
                          ).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })
                        : ""}
                    </span>
                  </p>
                )}
                {subscriptionData.subscription.status === "trialing" &&
                  subscriptionData.subscription.trial_end && (
                    <p className="text-xs text-blue-700">
                      {Math.ceil(
                        (new Date(
                          subscriptionData.subscription.trial_end
                        ).getTime() -
                          Date.now()) /
                          (1000 * 60 * 60 * 24)
                      ) > 0
                        ? `${Math.ceil(
                            (new Date(
                              subscriptionData.subscription.trial_end
                            ).getTime() -
                              Date.now()) /
                              (1000 * 60 * 60 * 24)
                          )} days left in your trial`
                        : "Trial ending soon"}
                    </p>
                  )}
              </div>
              <div className="flex-1 flex justify-end">
                <Button
                  onClick={handleManageSubscription}
                  variant="outline"
                  disabled={customerPortal.isPending}
                  className="border-gray-300"
                >
                  {customerPortal.isPending ? "Loading..." : "Manage"}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between py-4">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900">
                    No Active Plan
                  </span>
                  <Badge
                    variant="secondary"
                    className="text-xs px-2 py-0.5 hover:bg-gray-100"
                  >
                    Free
                  </Badge>
                </div>
                <p className="text-xs text-gray-600">
                  Upgrade to unlock premium features and grow your business
                </p>
              </div>
              <div className="flex-1 flex justify-end">
                <Button
                  onClick={handleBuyPlan}
                  className="bg-primary-500 hover:bg-primary-600"
                >
                  Buy Plan
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Change Password Dialog */}
      <ChangePasswordDialog
        open={changePasswordOpen}
        onOpenChange={setChangePasswordOpen}
      />

      {/* Plans Selection Dialog */}
      <PlansSelectionDialog
        open={plansDialogOpen}
        onOpenChange={setPlansDialogOpen}
      />
    </div>
  );
}
