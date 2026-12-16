"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Coins, ExternalLink } from "lucide-react";
import { usePurchaseHistory } from "@/hooks/api/useCredits";
import { format } from "date-fns";

export function CreditPurchaseHistory() {
  const {
    data: purchases,
    isLoading,
    error,
  } = usePurchaseHistory({ limit: 10 });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "succeeded":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300";
      case "failed":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300";
      case "pending":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300";
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Purchase History</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500">Loading purchase history...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Purchase History</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-red-500">Failed to load purchase history</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Purchase History</CardTitle>
      </CardHeader>
      <CardContent>
        {purchases && purchases.length > 0 ? (
          <div className="space-y-4">
            {purchases.map((purchase) => (
              <div
                key={purchase._id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <Coins className="h-5 w-5 text-green-500" />
                    <div>
                      <p className="font-semibold">
                        ${purchase.dollarAmount.toFixed(2)}
                      </p>
                      <p className="text-sm text-gray-500">
                        {purchase.creditsPurchased.toFixed(2)} minutes
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <p className="text-sm text-gray-500">
                      {format(new Date(purchase.purchasedAt), "MMM dd, yyyy")}
                    </p>
                    <p className="text-xs text-gray-400">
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
                      className="text-blue-500 hover:text-blue-700"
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
            <Coins className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">No purchase history yet</p>
            <p className="text-sm text-gray-400">
              Your minute purchases will appear here
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
