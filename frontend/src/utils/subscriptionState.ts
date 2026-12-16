// Utility to manage subscription success state
// Prevents showing success messages multiple times

const SUBSCRIPTION_SUCCESS_KEY = "subscription_success_shown";
const SUCCESS_EXPIRY_TIME = 24 * 60 * 60 * 1000; // 24 hours

export interface SubscriptionSuccessState {
  shown: boolean;
  timestamp: number;
  planId?: string;
  planName?: string;
}

export const subscriptionStateManager = {
  // Mark subscription success as shown
  markSuccessShown: (planId?: string, planName?: string) => {
    const state: SubscriptionSuccessState = {
      shown: true,
      timestamp: Date.now(),
      planId,
      planName,
    };

    if (typeof window !== "undefined") {
      localStorage.setItem(SUBSCRIPTION_SUCCESS_KEY, JSON.stringify(state));
    }
  },

  // Check if success has been shown recently
  hasSuccessBeenShown: (): boolean => {
    if (typeof window === "undefined") return false;

    try {
      const stored = localStorage.getItem(SUBSCRIPTION_SUCCESS_KEY);
      if (!stored) return false;

      const state: SubscriptionSuccessState = JSON.parse(stored);
      const now = Date.now();

      // Check if success was shown within the expiry time
      return now - state.timestamp < SUCCESS_EXPIRY_TIME;
    } catch {
      return false;
    }
  },

  // Get stored success state
  getSuccessState: (): SubscriptionSuccessState | null => {
    if (typeof window === "undefined") return null;

    try {
      const stored = localStorage.getItem(SUBSCRIPTION_SUCCESS_KEY);
      if (!stored) return null;

      return JSON.parse(stored);
    } catch {
      return null;
    }
  },

  // Clear success state (useful for testing or manual reset)
  clearSuccessState: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(SUBSCRIPTION_SUCCESS_KEY);
    }
  },

  // Check if we should show success for a specific plan
  shouldShowSuccess: (currentPlanId?: string): boolean => {
    const state = subscriptionStateManager.getSuccessState();

    if (!state) return false;
    if (subscriptionStateManager.hasSuccessBeenShown()) return false;

    // If plan ID is provided, only show for that specific plan
    if (currentPlanId && state.planId && state.planId !== currentPlanId) {
      return false;
    }

    return true;
  },
};
