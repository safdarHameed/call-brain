"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Coins, Loader2 } from "lucide-react";
import { useCreditPurchase, useCalculateCredits } from "@/hooks/api/useCredits";
import { useToastContext } from "@/providers/ToastProvider";

interface PurchaseCreditsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentBalance: number;
}

export function PurchaseCreditsDialog({
  open,
  onOpenChange,
  currentBalance,
}: PurchaseCreditsDialogProps) {
  const [amount, setAmount] = useState("10");
  const [previewCredits, setPreviewCredits] = useState(0);
  const [conversionRate, setConversionRate] = useState(1.017); // Default fallback
  const { purchaseCredits, isLoading, isCalculating } = useCreditPurchase();
  const calculateMutation = useCalculateCredits();
  const { success, error: showError } = useToastContext();

  // Fetch conversion rate when dialog opens
  useEffect(() => {
    if (open) {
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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Calculate preview when amount changes
  useEffect(() => {
    const numAmount = parseFloat(amount) || 0;
    if (numAmount >= 10) {
      setPreviewCredits(numAmount * conversionRate);
    } else {
      setPreviewCredits(0);
    }
  }, [amount, conversionRate]);

  const handlePurchase = async () => {
    const numAmount = parseFloat(amount);

    if (numAmount < 10) {
      showError("Minimum purchase amount is $10");
      return;
    }

    try {
      const result: any = await purchaseCredits(numAmount);

      if (result.success) {
        success(
          `Successfully purchased ${result.result.creditsPurchased.toFixed(
            2
          )} minutes!`
        );
        onOpenChange(false);
        setAmount("10"); // Reset to default
      } else {
        showError(result.error || "Purchase failed");
      }
    } catch (error) {
      showError("Purchase failed. Please try again.");
    }
  };

  const newBalance = currentBalance + previewCredits;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Purchase Minutes</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Summary Section */}
          {previewCredits > 0 && (
            <div className="bg-primary-50 rounded-lg p-4 border border-primary-200">
              <p className="text-sm text-primary-700">
                You're adding{" "}
                <span className="text-primary-900 font-semibold">
                  ${parseFloat(amount).toFixed(2)}
                </span>{" "}
                your new balance will be{" "}
                <span className="text-primary-900 font-semibold flex items-center gap-1">
                  <Coins className="h-4 w-4 text-primary-600" />
                  {newBalance.toFixed(2)} minutes
                </span>
              </p>
            </div>
          )}

          {/* Amount Input */}
          <div className="space-y-2">
            <Label htmlFor="amount">Amount to Purchase</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-primary-600">
                $
              </span>
              <Input
                id="amount"
                type="number"
                min="10"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-8"
                placeholder="10.00"
              />
            </div>
            <p className="text-xs text-primary-600">Minimum purchase: $10.00</p>
          </div>

          {/* Preview */}
          {previewCredits > 0 && (
            <div className="text-sm text-primary-700">
              <p>
                You'll receive:{" "}
                <span className="font-semibold text-primary-900">
                  {previewCredits.toFixed(2)} minutes
                </span>
              </p>
              <p className="text-xs text-primary-600">
                Rate: $1 = {conversionRate} minutes
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end space-x-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handlePurchase}
              disabled={isLoading || isCalculating || previewCredits === 0}
              className="bg-primary-600 hover:bg-primary-700 text-on-primary"
            >
              {isLoading || isCalculating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                "Purchase"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
