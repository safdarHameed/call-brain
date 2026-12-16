"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Coins, Plus } from "lucide-react";
import { useCreditBalance, useCalculateCredits } from "@/hooks/api/useCredits";
import { PurchaseCreditsDialog } from "./PurchaseCreditsDialog";
import { useAuth } from "@/contexts/AuthContext";

export function CreditBalanceCard() {
  const { state } = useAuth();
  const isTeamMember = state.user?.isTeamMember === true;
  const isDeveloper = isTeamMember && state.user?.accessLevel === "developer";
  const [isPurchaseDialogOpen, setIsPurchaseDialogOpen] = useState(false);
  const [conversionRate, setConversionRate] = useState(1.017); // Default fallback
  const { data: balance, isLoading, error } = useCreditBalance();
  const calculateMutation = useCalculateCredits();

  const currentBalance = balance?.balance || 0;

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

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Minutes Balance</span>
            <Badge variant="secondary">Current Balance</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
            <div className="flex items-center justify-between mb-4">
            <div className="flex flex-col space-y-1">
            <div className="flex items-center space-x-2">
              <Coins className="h-6 w-6 text-green-500" />
              <span className="text-2xl font-bold">
                  {currentBalance.toFixed(2)} Minutes
                </span>
              </div>
              <span className="text-sm text-gray-600 ml-8">
                ${dollarValue.toFixed(2)}
              </span>
            </div>
            {!isDeveloper && (
              <Button
                onClick={() => setIsPurchaseDialogOpen(true)}
                className="bg-green-600 hover:bg-green-700"
              >
                <Plus className="h-4 w-4 mr-2" />
                Buy More Minutes
              </Button>
            )}
          </div>

          {error && (
            <p className="text-red-500 text-sm">
              Failed to load minutes balance
            </p>
          )}

          {isLoading && (
            <p className="text-gray-500 text-sm">Loading balance...</p>
          )}
        </CardContent>
      </Card>

      <PurchaseCreditsDialog
        open={isPurchaseDialogOpen}
        onOpenChange={setIsPurchaseDialogOpen}
        currentBalance={currentBalance}
      />
    </>
  );
}
