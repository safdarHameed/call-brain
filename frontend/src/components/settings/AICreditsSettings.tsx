"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Coins, Plus, CreditCard, ExternalLink, History, Zap, Lock } from "lucide-react";
import {
  useCreditBalance,
  usePurchaseHistory,
  useCalculateCredits,
  useAutoRechargeSettings,
  useUpdateAutoRechargeSettings,
} from "@/hooks/api/useCredits";
import { PurchaseCreditsDialog } from "./PurchaseCreditsDialog";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";

export function AICreditsSettings() {
  const { state } = useAuth();
  const isTeamMember = state.user?.isTeamMember === true;
  const isDeveloper = isTeamMember && state.user?.accessLevel === "developer";
  const [isPurchaseDialogOpen, setIsPurchaseDialogOpen] = useState(false);
  const [conversionRate, setConversionRate] = useState(1.017); // Default fallback
  const { data: balance, isLoading, error } = useCreditBalance();
  const {
    data: purchases,
    isLoading: historyLoading,
    error: historyError,
  } = usePurchaseHistory({ limit: 10 });
  const calculateMutation = useCalculateCredits();
  const {
    data: autoRechargeSettings,
    isLoading: autoRechargeLoading,
  } = useAutoRechargeSettings();
  const updateAutoRechargeMutation = useUpdateAutoRechargeSettings();

  const currentBalance = balance?.balance || 0;

  // Auto-recharge form state
  const [autoRechargeEnabled, setAutoRechargeEnabled] = useState(false);
  const [threshold, setThreshold] = useState(0);
  const [rechargeAmount, setRechargeAmount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  // Initialize form from API data
  useEffect(() => {
    if (autoRechargeSettings) {
      setAutoRechargeEnabled(autoRechargeSettings.enabled || false);
      setThreshold(autoRechargeSettings.threshold || 0);
      setRechargeAmount(autoRechargeSettings.rechargeAmount || 0);
    }
  }, [autoRechargeSettings]);

  // Fetch conversion rate on mount
  useEffect(() => {
    const fetchConversionRate = async () => {
      try {
        // Use a sample amount to get the conversion rate
        const result = await calculateMutation.mutateAsync(10);
        setConversionRate(result.conversionRate);
      } catch (error) {
        // If calculation fails, keep default rate
        console.error("Failed to fetch conversion rate:", error);
      }
    };
    fetchConversionRate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Calculate dollar value from minutes
  const dollarValue = currentBalance / conversionRate;

  // Handle auto-recharge settings save
  const handleSaveAutoRecharge = async () => {
    if (autoRechargeEnabled) {
      // Validate inputs when enabled
      if (threshold < 0) {
        alert("Threshold must be a non-negative number");
        return;
      }
      if (rechargeAmount < 10) {
        alert("Recharge amount must be at least $10");
        return;
      }
    }

    setIsSaving(true);
    try {
      await updateAutoRechargeMutation.mutateAsync({
        enabled: autoRechargeEnabled,
        threshold: threshold,
        rechargeAmount: rechargeAmount,
      });
    } catch (error) {
      console.error("Failed to save auto-recharge settings:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "succeeded":
        return "bg-green-100 text-green-700 border-green-200";
      case "failed":
        return "bg-red-100 text-red-700 border-red-200";
      case "pending":
        return "bg-yellow-100 text-yellow-700 border-yellow-200";
      default:
        return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  return (
    <div className="max-w-2xl space-y-8">
      {/* Minutes Balance Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-primary-200">
          <CreditCard className="h-5 w-5 text-primary-600" />
          <h2 className="text-lg font-medium text-primary-900">AI Minutes</h2>
        </div>

        <div className="flex items-center justify-between py-4">
          <div className="flex-1">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-primary-700">
                  Minutes Balance
                </span>
                <Badge
                  variant="secondary"
                  className="bg-primary-100 text-primary-700 border-primary-200"
                >
                  Current Balance
                </Badge>
              </div>
              <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Coins className="h-6 w-6 text-primary-600" />
                <span className="text-2xl font-bold text-primary-900">
                    {isLoading
                      ? "Loading..."
                      : `${currentBalance.toFixed(2)} Minutes`}
                  </span>
                </div>
                {!isLoading && (
                  <span className="text-sm text-primary-600 ml-8">
                    ${dollarValue.toFixed(2)}
                </span>
                )}
              </div>
              {error && (
                <p className="text-sm text-red-600">
                  Failed to load minutes balance
                </p>
              )}
            </div>
          </div>
          {!isDeveloper && (
          <div className="flex-1 flex justify-end">
            <Button
              onClick={() => setIsPurchaseDialogOpen(true)}
              disabled={isLoading}
              className="bg-primary-600 hover:bg-primary-700 text-on-primary"
            >
              <Plus className="h-4 w-4 mr-2" />
              Buy More Minutes
            </Button>
          </div>
          )}
        </div>
      </div>

      {/* Auto-Recharge Section - Hidden for developers */}
      {!isDeveloper && (
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-primary-200">
          <Zap className="h-5 w-5 text-primary-600" />
          <h2 className="text-lg font-medium text-primary-900">
            Auto-Recharge Settings
          </h2>
        </div>

        {autoRechargeLoading ? (
          <div className="py-8 text-center">
            <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-primary-600">Loading auto-recharge settings...</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Enable/Disable Toggle */}
            <div className="flex items-center justify-between p-4 border border-primary-200 rounded-lg">
              <div className="flex-1">
                <Label htmlFor="auto-recharge-toggle" className="text-base font-medium text-primary-900">
                  Enable Auto-Recharge
                </Label>
                <p className="text-sm text-primary-600 mt-1">
                  Automatically purchase minutes when your balance falls below the threshold
                </p>
              </div>
              <Switch
                id="auto-recharge-toggle"
                checked={autoRechargeEnabled}
                onCheckedChange={setAutoRechargeEnabled}
              />
            </div>

            {/* Settings Form */}
            {autoRechargeEnabled && (
              <div className="space-y-4 p-4 border border-primary-200 rounded-lg bg-primary-50/50">
                {/* Threshold Input */}
                <div className="space-y-2">
                  <Label htmlFor="threshold" className="text-sm font-medium text-primary-900">
                    Threshold (Minutes)
                  </Label>
                  <Input
                    id="threshold"
                    type="number"
                    min="0"
                    step="0.01"
                    value={threshold}
                    onChange={(e) => setThreshold(parseFloat(e.target.value) || 0)}
                    placeholder="e.g., 10"
                    className="max-w-xs"
                  />
                  <p className="text-xs text-primary-600">
                    Auto-recharge will trigger when your balance falls below this amount
                  </p>
                </div>

                {/* Recharge Amount Input */}
                <div className="space-y-2">
                  <Label htmlFor="recharge-amount" className="text-sm font-medium text-primary-900">
                    Recharge Amount (Dollars)
                  </Label>
                  <Input
                    id="recharge-amount"
                    type="number"
                    min="10"
                    step="0.01"
                    value={rechargeAmount}
                    onChange={(e) => setRechargeAmount(parseFloat(e.target.value) || 0)}
                    placeholder="e.g., 50"
                    className="max-w-xs"
                  />
                  <p className="text-xs text-primary-600">
                    Amount to charge when auto-recharge is triggered (minimum $10)
                  </p>
                </div>

                {/* Save Button */}
                <div className="pt-2">
                  <Button
                    onClick={handleSaveAutoRecharge}
                    disabled={isSaving || updateAutoRechargeMutation.isPending}
                    className="bg-primary-600 hover:bg-primary-700 text-on-primary"
                  >
                    {isSaving || updateAutoRechargeMutation.isPending
                      ? "Saving..."
                      : "Save Settings"}
                  </Button>
                </div>
              </div>
            )}

            {/* Info when disabled */}
            {!autoRechargeEnabled && (
              <div className="p-4 border border-primary-200 rounded-lg bg-primary-50/30">
                <p className="text-sm text-primary-600">
                  Enable auto-recharge to automatically purchase minutes when your balance is low.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Purchase History Section - Hidden for developers */}
      {!isDeveloper && (
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-primary-200">
          <History className="h-5 w-5 text-primary-600" />
          <h2 className="text-lg font-medium text-primary-900">
            Purchase History
          </h2>
        </div>

        {historyLoading ? (
          <div className="py-8 text-center">
            <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-primary-600">Loading purchase history...</p>
          </div>
        ) : historyError ? (
          <div className="py-8 text-center">
            <p className="text-red-600">Failed to load purchase history</p>
          </div>
        ) : purchases && purchases.length > 0 ? (
          <div className="space-y-4">
            {purchases.map((purchase) => (
              <div
                key={purchase._id}
                className="flex items-center justify-between p-4 border border-primary-200 rounded-lg hover:bg-primary-50 transition-colors"
              >
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <Coins className="h-5 w-5 text-primary-600" />
                    <div>
                      <p className="font-semibold text-primary-900">
                        ${purchase.dollarAmount.toFixed(2)}
                      </p>
                      <p className="text-sm text-primary-600">
                        {purchase.creditsPurchased.toFixed(2)} minutes
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <p className="text-sm text-primary-700">
                      {format(new Date(purchase.purchasedAt), "MMM dd, yyyy")}
                    </p>
                    <p className="text-xs text-primary-500">
                      {format(new Date(purchase.purchasedAt), "HH:mm")}
                    </p>
                  </div>

                  <Badge className={getStatusColor(purchase.status)}>
                    {purchase.status}
                  </Badge>

                  {purchase.metadata?.receiptUrl && (
                    <a
                      href={purchase.metadata.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-600 hover:text-primary-700 transition-colors"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Coins className="h-12 w-12 text-primary-400 mx-auto mb-4" />
            <p className="text-primary-600">No purchase history yet</p>
            <p className="text-sm text-primary-500">
              Your minute purchases will appear here
            </p>
          </div>
        )}
      </div>
      )}

      {/* Developer restriction notice */}
      {isDeveloper && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-3">
          <Lock className="h-5 w-5 text-amber-600" />
          <div>
            <p className="font-medium text-amber-800">Developer Access</p>
            <p className="text-sm text-amber-600">
              Billing features are restricted. Contact an admin to purchase credits or manage auto-recharge.
            </p>
          </div>
        </div>
      )}

      {/* Purchase Credits Dialog */}
      <PurchaseCreditsDialog
        open={isPurchaseDialogOpen}
        onOpenChange={setIsPurchaseDialogOpen}
        currentBalance={currentBalance}
      />
    </div>
  );
}
