import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { handleApiError } from "@/utils/errorHandler";

// Type for successResponse format
interface SuccessResponse<T> {
  success: boolean;
  data: {
    message: string;
    data: T;
  };
  message: string;
}

// Types
export interface CreditBalance {
  balance: number;
  totalPurchased: number;
  totalUsed: number;
  lastUpdated: string;
}

export interface CreditPurchase {
  _id: string;
  userId: string;
  dollarAmount: number;
  creditsPurchased: number;
  conversionRate: number;
  status: "pending" | "processing" | "succeeded" | "failed" | "canceled";
  creditsApplied: boolean;
  purchasedAt: string;
  paidAt?: string;
  appliedAt?: string;
  metadata?: {
    paymentMethod?: string;
    receiptUrl?: string;
  };
}

export interface CreditCalculation {
  dollarAmount: number;
  credits: number;
  conversionRate: number;
}

export interface AutoRechargeSettings {
  enabled: boolean;
  threshold: number;
  rechargeAmount: number;
}

export interface PurchaseCreditsParams {
  amount: number;
}

export interface PurchaseCreditsResponse {
  purchaseId: string;
  amount: number;
  creditsPurchased: number;
  status: string;
  receiptUrl?: string;
}

// API functions
const creditsApi = {
  // Purchase credits
  purchaseCredits: async (
    params: PurchaseCreditsParams
  ): Promise<PurchaseCreditsResponse> => {
    const response = await apiService.post<
      SuccessResponse<PurchaseCreditsResponse>
    >("/credits/purchase", params);
    return response.data.data; // Access nested data
  },

  // Get credit balance
  getCreditBalance: async (): Promise<CreditBalance> => {
    const response = await apiService.get<SuccessResponse<CreditBalance>>(
      "/credits/balance"
    );
    return response.data.data; // Access nested data
  },

  // Get purchase history
  getPurchaseHistory: async (params?: {
    limit?: number;
    offset?: number;
  }): Promise<CreditPurchase[]> => {
    const response = await apiService.get<SuccessResponse<CreditPurchase[]>>(
      "/credits/history",
      { params }
    );
    return response.data.data; // Access nested data
  },

  // Calculate credits
  calculateCredits: async (amount: number): Promise<CreditCalculation> => {
    const response = await apiService.post<SuccessResponse<CreditCalculation>>(
      "/credits/calculate",
      { amount }
    );
    return response.data.data; // Access nested data
  },

  // Get auto-recharge settings
  getAutoRechargeSettings: async (): Promise<AutoRechargeSettings> => {
    const response = await apiService.get<SuccessResponse<AutoRechargeSettings>>(
      "/credits/auto-recharge"
    );
    return response.data.data; // Access nested data
  },

  // Update auto-recharge settings
  updateAutoRechargeSettings: async (
    settings: AutoRechargeSettings
  ): Promise<AutoRechargeSettings> => {
    const response = await apiService.put<SuccessResponse<AutoRechargeSettings>>(
      "/credits/auto-recharge",
      settings
    );
    return response.data.data; // Access nested data
  },
};

// Hooks
export const useCreditBalance = () => {
  return useQuery({
    queryKey: ["credits", "balance"],
    queryFn: creditsApi.getCreditBalance,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

export const usePurchaseHistory = (params?: {
  limit?: number;
  offset?: number;
}) => {
  return useQuery({
    queryKey: ["credits", "history", params],
    queryFn: () => creditsApi.getPurchaseHistory(params),
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
};

export const useCalculateCredits = () => {
  return useMutation({
    mutationFn: creditsApi.calculateCredits,
  });
};

export const usePurchaseCredits = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: creditsApi.purchaseCredits,
    onSuccess: () => {
      // Invalidate and refetch credit balance and history
      queryClient.invalidateQueries({ queryKey: ["credits", "balance"] });
      queryClient.invalidateQueries({ queryKey: ["credits", "history"] });
    },
    onError: (error) => {
      handleApiError(error, "Failed to purchase credits");
    },
  });
};

// Utility hook for credit purchase flow
export const useCreditPurchase = () => {
  const purchaseMutation = usePurchaseCredits();
  const calculateMutation = useCalculateCredits();
  const balanceQuery = useCreditBalance();

  const purchaseCredits = async (amount: number) => {
    try {
      // Validate minimum amount
      if (amount < 10) {
        throw new Error("Minimum purchase amount is $10");
      }

      // Calculate credits first (preview)
      const calculation = await calculateMutation.mutateAsync(amount);

      // Proceed with purchase
      const result = await purchaseMutation.mutateAsync({ amount });

      return {
        success: true,
        calculation,
        result,
      };
    } catch (error : any) {

      return {
        success: false,
        error:  error.response.data.error.message || error.response.data.error || "Purchase failed",
      };
    }
  };

  return {
    purchaseCredits,
    isLoading: purchaseMutation.isPending,
    isCalculating: calculateMutation.isPending,
    balance: balanceQuery.data,
    isBalanceLoading: balanceQuery.isLoading,
    error: purchaseMutation.error,
  };
};

// Auto-recharge hooks
export const useAutoRechargeSettings = () => {
  return useQuery({
    queryKey: ["credits", "auto-recharge"],
    queryFn: creditsApi.getAutoRechargeSettings,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

export const useUpdateAutoRechargeSettings = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: creditsApi.updateAutoRechargeSettings,
    onSuccess: () => {
      // Invalidate auto-recharge settings query
      queryClient.invalidateQueries({ queryKey: ["credits", "auto-recharge"] });
      // Also invalidate balance to show updated balance after auto-recharge
      queryClient.invalidateQueries({ queryKey: ["credits", "balance"] });
    },
    onError: (error) => {
      handleApiError(error, "Failed to update auto-recharge settings");
    },
  });
};
