const Stripe = require("stripe");
const Agent = require("../models/agent");
const User = require("../models/user");
const Subscription = require("../models/Subscription");

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const ALLOWED_STATUSES = new Set(["active", "trialing"]);

function extractAgentId(payload) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const candidates = [
    payload.agent_id,
    payload.agentId,
    payload.assistant_id,
    payload.assistantId,
    payload?.call?.agent_id,
    payload?.call?.agentId,
    payload?.call?.assistant?.id,
    payload?.message?.assistant?.id,
    payload?.assistant?.id,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }

  return null;
}

async function verifyActiveSubscription(req, res, next) {
  try {
    const agentId = extractAgentId(req.body);

    if (!agentId) {
      console.warn("[PlanGuard] Missing agent identifier in webhook payload");
      return res.status(400).json({
        success: false,
        message: "agentId missing in webhook payload",
      });
    }

    console.log(`[PlanGuard] Verifying plan for agent ${agentId}`);

    const agent = await Agent.findOne({ agentId }).populate("createdBy");

    if (!agent) {
      console.warn(`[PlanGuard] Agent ${agentId} not found`);
      return res.status(404).json({
        success: false,
        message: "Agent not found",
      });
    }

    const owner = agent.createdBy || (await User.findById(agent.createdBy));

    if (!owner) {
      console.warn(
        `[PlanGuard] Creator not found for agent ${agentId} (user ${agent.createdBy})`
      );
      return res.status(404).json({
        success: false,
        message: "Agent owner not found",
      });
    }

    console.log(`[PlanGuard] Checking subscription for user ${owner._id}`);

    const subscription = await Subscription.findOne({
      client_id: owner._id,
      plan_type: "client_plan",
    })
      .sort({ createdAt: -1 })
      .lean();

    if (!subscription) {
      console.warn(
        `[PlanGuard] No client plan subscription found for user ${owner._id}`
      );
      return res.status(403).json({
        success: false,
        message: "No active subscription",
      });
    }

    if (!subscription.stripe_subscription_id) {
      console.warn(
        `[PlanGuard] Subscription ${subscription._id} missing Stripe subscription id`
      );
      return res.status(403).json({
        success: false,
        message: "Subscription not linked to Stripe",
      });
    }

    const requestOptions = subscription.stripe_account_id
      ? { stripeAccount: subscription.stripe_account_id }
      : undefined;

    let stripeSubscription;
    try {
      stripeSubscription = await stripe.subscriptions.retrieve(
        subscription.stripe_subscription_id,
        requestOptions
      );
    } catch (err) {
      console.error(
        `[PlanGuard] Failed to retrieve Stripe subscription ${subscription.stripe_subscription_id}:`,
        err.message
      );
      return res.status(403).json({
        success: false,
        message: "Unable to verify subscription",
      });
    }

    console.log(
      `[PlanGuard] Stripe subscription status: ${stripeSubscription.status}`
    );

    if (!ALLOWED_STATUSES.has(stripeSubscription.status)) {
      console.warn(
        `[PlanGuard] Subscription ${subscription.stripe_subscription_id} not active`
      );
      return res.status(403).json({
        success: false,
        message: "Subscription inactive",
      });
    }

    console.log(`[PlanGuard] Subscription validated for agent ${agentId}`);

    req.agent = agent;
    req.subscription = subscription;
    req.stripeSubscription = stripeSubscription;

    return next();
  } catch (error) {
    console.error("[PlanGuard] Middleware error:", error);
    return res.status(500).json({
      success: false,
      message: "Subscription verification failed",
    });
  }
}

module.exports = verifyActiveSubscription;
