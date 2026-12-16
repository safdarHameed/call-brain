/**
 * Stripe Controller
 * Handles Stripe Connect Standard OAuth operations for admin and agency users.
 */

const StripeConnectService = require("../services/stripe/stripeConnectService");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");
const User = require("../models/user");
const Subscription = require("../models/Subscription");
const AgencyPlan = require("../models/AgencyPlan");
const ClientPlan = require("../models/ClientPlan");

const BLOCKING_SUBSCRIPTION_STATUSES = [
  "active",
  "past_due",
  "trialing",
  "incomplete",
];

function buildSubscriptionSummary(subscriptions = []) {
  const byStatus = {};
  const blockingByStatus = {};
  const byPlanType = {};
  const blockingByPlanType = {};

  for (const sub of subscriptions) {
    byStatus[sub.status] = (byStatus[sub.status] || 0) + 1;
    byPlanType[sub.plan_type] = (byPlanType[sub.plan_type] || 0) + 1;

    if (BLOCKING_SUBSCRIPTION_STATUSES.includes(sub.status)) {
      blockingByStatus[sub.status] = (blockingByStatus[sub.status] || 0) + 1;
      blockingByPlanType[sub.plan_type] =
        (blockingByPlanType[sub.plan_type] || 0) + 1;
    }
  }

  return {
    totalSubscriptionCount: subscriptions.length,
    subscriptionCountsByStatus: byStatus,
    subscriptionCountsByPlanType: byPlanType,
    blockingByStatus,
    blockingByPlanType,
    blockingSubscriptionCount: Object.values(blockingByStatus).reduce(
      (acc, count) => acc + count,
      0
    ),
  };
}

async function removePlansForStripeAccount(user) {
  if (!user?.stripeAccountId) {
    return { removedAgencyPlans: 0, removedClientPlans: 0 };
  }

  if (user.role === "admin") {
    const result = await AgencyPlan.deleteMany({
      stripe_account_id: user.stripeAccountId,
    });
    return {
      removedAgencyPlans: result.deletedCount || 0,
      removedClientPlans: 0,
    };
  }

  if (user.role === "agency") {
    const result = await ClientPlan.deleteMany({
      stripe_account_id: user.stripeAccountId,
    });
    return {
      removedAgencyPlans: 0,
      removedClientPlans: result.deletedCount || 0,
    };
  }

  return { removedAgencyPlans: 0, removedClientPlans: 0 };
}

/**
 * Initiates Stripe Connect OAuth for admin or agency.
 * POST /api/stripe/connect
 */
const connectStripeAccount = catchAsync(async (req, res) => {
  const { id: userId, email, role } = req.user;

  // Only admin and agency can connect Stripe accounts
  if (!["admin", "agency"].includes(role)) {
    throw new AppError(
      "Only admin and agency users can connect Stripe accounts",
      403
    );
  }

  const result = await StripeConnectService.createOAuthUrl(userId, email, role);

  successResponse(res, {
    message: "Stripe Connect OAuth URL created",
    data: {
      authorizationUrl: result.authorizationUrl,
      state: result.state,
      redirectUri: result.redirectUri,
    },
  });
});

/**
 * Handles OAuth callback from Stripe.
 * GET /api/stripe/oauth/callback
 */
const handleOAuthCallback = catchAsync(async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    const frontendUrl = process.env.FRONTEND_URL;
    return res.redirect(
      `${frontendUrl}/agency/saas-configurator?stripe_error=${encodeURIComponent(
        error
      )}`
    );
  }

  const result = await StripeConnectService.handleOAuthCallback(code, state);

  const frontendUrl = process.env.FRONTEND_URL;
  res.redirect(
    `${frontendUrl}/agency/saas-configurator?stripe_connected=true&account_id=${result.accountId}`
  );
});

/**
 * Gets the current Stripe Connect account status.
 * GET /api/stripe/account-status
 */
const getAccountStatus = catchAsync(async (req, res) => {
  const { id: userId, role } = req.user;

  // Only admin and agency can check Stripe account status
  if (!["admin", "agency"].includes(role)) {
    throw new AppError(
      "Only admin and agency users can check Stripe account status",
      403
    );
  }

  const status = await StripeConnectService.getAccountStatus(userId);

  successResponse(res, {
    message: "Stripe account status retrieved successfully",
    data: status,
  });
});

/**
 * Checks if user has active subscriptions that would prevent Stripe account disconnect.
 * GET /api/stripe/check-active-subscriptions
 */
const checkActiveSubscriptions = catchAsync(async (req, res) => {
  const { id: userId, role } = req.user;
  const user = await User.findById(userId);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  if (!["admin", "agency"].includes(role)) {
    throw new AppError(
      "Only admin and agency users can manage Stripe connections",
      403
    );
  }

  const summary = await checkActiveSubscriptionsLogic(user);

  successResponse(
    res,
    {
      message: "Stripe disconnect readiness evaluated",
      data: summary,
    },
    "Stripe disconnect readiness evaluated"
  );
});

const checkActiveSubscriptionsLogic = async (user) => {
  try {
    if (!user.stripeAccountId) {
      return {
        stripeAccountId: null,
        canDisconnect: true,
        blockingSubscriptionCount: 0,
        blockingByStatus: {},
        blockingByPlanType: {},
        totalSubscriptionCount: 0,
        subscriptionCountsByStatus: {},
        subscriptionCountsByPlanType: {},
        message: null,
      };
    }

    const subscriptions = await Subscription.find({
      stripe_account_id: user.stripeAccountId,
    }).lean();

    const summary = buildSubscriptionSummary(subscriptions);
    const canDisconnect = summary.blockingSubscriptionCount === 0;

    return {
      stripeAccountId: user.stripeAccountId,
      canDisconnect,
      blockingSubscriptionCount: summary.blockingSubscriptionCount,
      blockingByStatus: summary.blockingByStatus,
      blockingByPlanType: summary.blockingByPlanType,
      totalSubscriptionCount: summary.totalSubscriptionCount,
      subscriptionCountsByStatus: summary.subscriptionCountsByStatus,
      subscriptionCountsByPlanType: summary.subscriptionCountsByPlanType,
      message: canDisconnect
        ? null
        : "Subscriptions exist for this Stripe account. Delete subscriptions from Stripe to disconnect it.",
    };
  } catch (err) {
    console.error("Error checking Stripe disconnect readiness:", err);
    throw new AppError(
      "Failed to check Stripe disconnect readiness: " + err.message,
      500
    );
  }
};

/**
 * Disconnects the Stripe Connect account using OAuth deauthorization.
 * POST /api/stripe/disconnect
 */
const disconnectAccount = catchAsync(async (req, res) => {
  const { id: userId } = req.user;
  const user = await User.findById(userId);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  if (!["admin", "agency"].includes(user.role)) {
    throw new AppError(
      "Only admin and agency users can disconnect Stripe accounts",
      403
    );
  }

  const readiness = await checkActiveSubscriptionsLogic(user);

  if (!readiness.canDisconnect) {
    throw new AppError(
      readiness.message ||
        "Cannot disconnect Stripe account while subscriptions are still active. Please cancel all subscriptions in Stripe first.",
      400
    );
  }

  const planRemovalSummary = await removePlansForStripeAccount(user);

  await StripeConnectService.deauthorizeAccount(userId);

  successResponse(
    res,
    {
      message: "Stripe account disconnected successfully",
      data: {
        removedAgencyPlans: planRemovalSummary.removedAgencyPlans,
        removedClientPlans: planRemovalSummary.removedClientPlans,
      },
    },
    "Stripe account disconnected successfully"
  );
});

module.exports = {
  connectStripeAccount,
  handleOAuthCallback,
  getAccountStatus,
  checkActiveSubscriptions,
  disconnectAccount,
};
