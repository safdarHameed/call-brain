"use client";
import { usePublicAgencyPlans } from "@/hooks/api/usePublicPlans";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ClientPlan } from "@/types/plans";

export default function BillingAndAddOnsPage() {
  const { data: plans, isLoading } = usePublicAgencyPlans();
  const { data: subscriptionData } = useSubscriptionStatus();
  const currentPlanId = subscriptionData?.subscription?.plan?.id;

  if (isLoading) return <div>Loading plans...</div>;

  return (
    <div className="p-8">
      <h2 className="text-2xl font-bold mb-4">Plans</h2>
      <p className="mb-6 text-gray-600">
        Select a plan for your organization. <b>Monthly minutes</b> include the
        cost of every provider used during a call (LLM, TTS, STT, etc).{" "}
        <b>Addon minutes</b> apply when you exceed your monthly minutes.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans?.map((plan: ClientPlan) => {
          const monthlyPrice = plan.prices.find((p) => p.interval === "month");
          const yearlyPrice = plan.prices.find((p) => p.interval === "year");

          return (
            <Card
              key={plan._id}
              className={`p-6 ${
                plan._id === currentPlanId ? "border-primary-400 border-2" : ""
              }`}
            >
              <h3 className="text-lg font-bold mb-1">{plan.name}</h3>
              <div className="text-2xl font-bold mb-2">
                {monthlyPrice
                  ? `$${(monthlyPrice.amount / 100).toFixed(0)}/month`
                  : "No pricing"}
              </div>
              <div className="mb-2">
                Monthly minutes: {plan.limits.monthly_minutes}
              </div>
              <div className="mb-2">
                Voice agents: {plan.limits.voice_agents}
              </div>
              <div className="mb-2">
                Phone numbers: {plan.limits.phone_numbers}
              </div>
              <div className="mb-2">
                Addon minutes: $
                {(plan.addon_credit_pricing.price_per_minute / 100).toFixed(2)}
                /min
              </div>
              {plan._id === currentPlanId ? (
                <div className="text-primary-600 font-semibold mt-4">
                  Current Plan
                </div>
              ) : (
                <Button className="mt-4 w-full">Upgrade</Button>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
