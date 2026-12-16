const ClientPlan = require("../models/ClientPlan");
const AgencyPlan = require("../models/AgencyPlan");
const Subscription = require("../models/Subscription");
const User = require("../models/user");
const stripeConnectService = require("../services/stripe/stripeConnectService");
const { getAgencyClientCount } = require("../controllers/agencyController");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const UsageService = require("../services/usageService");
const WebhookController = require("./webhookController");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");
const catchAsync = require("../utils/catchAsync");

exports.createCheckoutSession = catchAsync(async (req, res, next) => {
  const { plan_id, plan_type, success_url, cancel_url } = req.body;

  if (!plan_id || !plan_type || !success_url || !cancel_url) {
    return next(
      new AppError(
        "plan_id, plan_type, success_url, and cancel_url are required",
        400
      )
    );
  }

  if (!["agency_plan", "client_plan"].includes(plan_type)) {
    return next(
      new AppError(
        "plan_type must be either 'agency_plan' or 'client_plan'",
        400
      )
    );
  }

  // STEP 1: Check for existing active subscription
  const existingSubscription = await Subscription.findOne({
    client_id: req.user._id,
    status: { $in: ["active", "trialing", "past_due"] },
    plan_type: plan_type,
  });

  if (existingSubscription) {
    // Check if trying to subscribe to same plan
    const samePlan =
      plan_type === "agency_plan"
        ? existingSubscription.agency_plan_id?.toString() === plan_id
        : existingSubscription.client_plan_id?.toString() === plan_id;

    if (samePlan) {
      return next(
        new AppError(
          "You already have an active subscription to this plan",
          400
        )
      );
    } else {
      return next(
        new AppError(
          "You already have an active subscription. Please cancel your current subscription first using 'Manage Plan' in the sidebar, then return to subscribe to a new plan.",
          400
        )
      );
    }
  }

  let session;

  if (plan_type === "agency_plan") {
    // Agency subscribing to Admin's plan
    const agencyPlan = await AgencyPlan.findById(plan_id);
    if (!agencyPlan) {
      return next(new AppError("Agency plan not found", 404));
    }
    // Check if user has more clients than the selected plan allows
    const currentClientCount = await getAgencyClientCount(req.user._id);

    if (currentClientCount > agencyPlan.limits.max_clients) {
      return next(
        new AppError(
          `You currently have ${currentClientCount} active clients, but the ${agencyPlan.name} plan only allows ${agencyPlan.limits.max_clients} clients. Please delete some clients before subscribing to this plan.`,
          400
        )
      );
    }

    // Find admin user (assuming there's only one admin or get the first one)
    const admin = await User.findOne({ role: "admin" });
    if (!admin || !admin.stripeAccountId) {
      return next(new AppError("Admin Stripe account not connected", 400));
    }

    // Get interval from request, default to 'month'
    const interval = req.body.interval || "month";
    const priceObj = agencyPlan.prices.find((p) => p.interval === interval);
    if (!priceObj) {
      return next(new AppError("No price found for selected interval", 400));
    }

    session = await stripeConnectService.createCheckoutSession(
      {
        priceId: priceObj.stripe_price_id,
        successUrl: success_url,
        cancelUrl: cancel_url,
        customerEmail: req.user.email,
        clientReferenceId: req.user._id.toString(),
        trialDays: agencyPlan.trial_days || null, // Pass trial days for agency plans
        metadata: {
          plan_type: "agency_plan",
          agency_plan_id: plan_id,
          subscriber_id: req.user._id.toString(),
          admin_id: admin._id.toString(),
          stripe_account_id: admin.stripeAccountId,
        },
      },
      admin.stripeAccountId
    );
  } else if (plan_type === "client_plan") {
    // Client subscribing to Agency's plan
    const clientPlan = await ClientPlan.findById(plan_id);
    if (!clientPlan) {
      return next(new AppError("Client plan not found", 404));
    }

    // Get the agency to validate Stripe account status
    const agency = await User.findById(clientPlan.agency_id);
    if (!agency) {
      return next(new AppError("Agency not found", 400));
    }

    // RESOURCE CHECKING: Verify client's current usage fits within the new plan limits
    const currentUsage = await UsageService.getClientUsage(req.user._id);

    // Check each resource limit (excluding monthly_minutes as it resets)
    const resourceChecks = {
      voice_agents:
        currentUsage.resources.voice_agents.used <=
        clientPlan.limits.voice_agents,
      phone_numbers:
        currentUsage.resources.phone_numbers.used <=
        clientPlan.limits.phone_numbers,
      knowledge_bases:
        currentUsage.resources.knowledge_bases.used <=
        clientPlan.limits.knowledge_bases,
      functions:
        currentUsage.resources.functions.used <= clientPlan.limits.functions,
      files: currentUsage.resources.files.used <= clientPlan.limits.files,
    };

    // Find resources that would exceed new limits
    const exceededResources = Object.entries(resourceChecks)
      .filter(([resource, isWithinLimit]) => !isWithinLimit)
      .map(([resource]) => resource);

    if (exceededResources.length > 0) {
      const resourceMessages = exceededResources.map((resource) => {
        const current = currentUsage.resources[resource].used;
        const limit = clientPlan.limits[resource];
        return `${resource.replace("_", " ")} (${current}/${limit})`;
      });

      return next(
        new AppError(
          `You currently exceed the limits for: ${resourceMessages.join(
            ", "
          )}. Please reduce your usage before subscribing to this plan.`,
          400
        )
      );
    }

    // Get interval from request, default to 'month'
    const interval = req.body.billing_interval || "month";
    const priceObj = clientPlan.prices.find((p) => p.interval === interval);
    if (!priceObj) {
      return next(new AppError("No price found for selected interval", 400));
    }

    session = await stripeConnectService.createCheckoutSession(
      {
        priceId: priceObj.stripe_price_id,
        successUrl: success_url,
        cancelUrl: cancel_url,
        customerEmail: req.user.email,
        clientReferenceId: req.user._id.toString(),
        metadata: {
          plan_type: "client_plan",
          client_plan_id: plan_id,
          agency_id: clientPlan.agency_id.toString(),
          subscriber_id: req.user._id.toString(),
          stripe_account_id: clientPlan.stripe_account_id, // Use stored account ID
        },
      },
      clientPlan.stripe_account_id // Use stored account ID
    );
  }

  return successResponse(
    res,
    { url: session.url },
    "Checkout session created successfully"
  );
});

/**
 * Create Stripe Customer Portal session for subscription management
 * POST /subscriptions/customer-portal
 */
exports.createCustomerPortalSession = catchAsync(async (req, res, next) => {
  const { return_url } = req.body;

  if (!return_url) {
    return next(new AppError("return_url is required", 400));
  }

  // Find user's active subscription
  const subscription = await Subscription.findOne({
    client_id: req.user._id,
    status: { $in: ["active", "trialing", "past_due"] },
  }).populate("agency_id");

  if (!subscription) {
    return next(new AppError("No active subscription found", 404));
  }

  // Verify agency has connected Stripe account
  if (!subscription.agency_id.stripeAccountId) {
    return next(new AppError("Agency Stripe account not connected", 400));
  }

  // Create customer portal session
  const session = await stripeConnectService.createCustomerPortalSession(
    {
      customer: subscription.stripe_customer_id,
      return_url: return_url,
    },
    subscription.agency_id.stripeAccountId
  );

  return successResponse(
    res,
    {
      url: session.url,
    },
    "Customer portal session created successfully"
  );
});

/**
 * Change agency plan (upgrade/downgrade)
 * POST /subscriptions/change-plan
 */
exports.changeAgencyPlan = catchAsync(async (req, res, next) => {
  const { plan_id, interval = "month" } = req.body;

  if (!plan_id) {
    return next(new AppError("plan_id is required", 400));
  }

  // Find existing subscription
  const existingSubscription = await Subscription.findOne({
    client_id: req.user._id,
    status: { $in: ["active", "trialing", "past_due"] },
    plan_type: "agency_plan",
  });

  if (!existingSubscription) {
    return next(new AppError("No active subscription found", 404));
  }

  // Get the new plan
  const newPlan = await AgencyPlan.findById(plan_id);
  if (!newPlan) {
    return next(new AppError("Plan not found", 404));
  }

  // Check if trying to change to same plan
  // We'll check for billing cycle changes later after getting Stripe data
  if (existingSubscription.agency_plan_id?.toString() === plan_id) {
    // This might be a billing cycle change, we'll check later
  }

  // DOWNGRADE SAFETY CHECK: Verify client count before downgrading
  const currentClientCount = await User.countDocuments({
    agencyId: req.user._id,
    role: "client",
    isActive: true,
  });

  const newPlanMaxClients = newPlan.limits?.max_clients || 0;

  // If downgrading and current clients exceed new plan limit
  if (currentClientCount > newPlanMaxClients) {
    return next(
      new AppError(
        `You currently have ${currentClientCount} active clients, but the "${newPlan.name}" plan only allows ${newPlanMaxClients} clients.`,
        400
      )
    );
  }

  // Find admin user
  const admin = await User.findOne({ role: "admin" });
  if (!admin || !admin.stripeAccountId) {
    return next(new AppError("Admin Stripe account not connected", 400));
  }

  // Get the new price
  const newPrice = newPlan.prices.find((p) => p.interval === interval);
  if (!newPrice) {
    return next(new AppError("No price found for selected interval", 400));
  }

  // Get current subscription from Stripe
  const stripeSubscription = await stripe.subscriptions.retrieve(
    existingSubscription.stripe_subscription_id,
    { stripeAccount: admin.stripeAccountId }
  );

  // Get the current subscription item ID
  const currentItem = stripeSubscription.items.data[0];
  if (!currentItem) {
    return next(new AppError("No subscription items found", 400));
  }

  // Check for billing cycle changes if same plan
  if (existingSubscription.agency_plan_id?.toString() === plan_id) {
    // Get current plan to find current interval
    const currentPlan = await AgencyPlan.findById(
      existingSubscription.agency_plan_id
    );
    if (currentPlan) {
      const currentPrice = currentPlan.prices.find(
        (p) => p.stripe_price_id === currentItem.price.id
      );
      const currentInterval = currentPrice ? currentPrice.interval : null;

      // Block if same plan AND same interval
      if (currentInterval === interval) {
        return next(
          new AppError(
            "You are already subscribed to this plan with the same billing cycle",
            400
          )
        );
      }
    }
  }

  // Update the subscription with new price
  const updatedSubscription = await stripe.subscriptions.update(
    existingSubscription.stripe_subscription_id,
    {
      items: [
        {
          id: currentItem.id,
          price: newPrice.stripe_price_id,
        },
      ],
      proration_behavior: "create_prorations", // or "always_invoice", "none"
      metadata: {
        plan_type: "agency_plan",
        agency_plan_id: plan_id,
        subscriber_id: req.user._id.toString(),
        admin_id: admin._id.toString(),
      },
    },
    { stripeAccount: admin.stripeAccountId }
  );

  // Update our database record
  await Subscription.findByIdAndUpdate(existingSubscription._id, {
    agency_plan_id: plan_id,
    current_period_end: updatedSubscription.current_period_end
      ? new Date(updatedSubscription.current_period_end * 1000)
      : undefined,
  });

  return successResponse(
    res,
    {
      subscription: {
        id: existingSubscription._id,
        status: updatedSubscription.status,
        current_period_end: updatedSubscription.current_period_end,
        new_plan: {
          id: newPlan._id,
          name: newPlan.name,
          max_clients: newPlan.limits.max_clients,
        },
      },
    },
    "Plan changed successfully"
  );
});

/**
 * Change client plan (upgrade/downgrade)
 * POST /api/subscription/change-client-plan
 */
exports.changeClientPlan = catchAsync(async (req, res, next) => {
  const { plan_id, interval = "month" } = req.body;

  if (!plan_id) {
    return next(new AppError("plan_id is required", 400));
  }

  // Find existing subscription
  const existingSubscription = await Subscription.findOne({
    client_id: req.user._id,
    status: { $in: ["active", "trialing", "past_due"] },
    plan_type: "client_plan",
  });

  if (!existingSubscription) {
    return next(new AppError("No active subscription found", 404));
  }

  // Get the new plan
  const newPlan = await ClientPlan.findById(plan_id);
  if (!newPlan) {
    return next(new AppError("Plan not found", 404));
  }

  // Check if trying to change to same plan
  // We'll check for billing cycle changes later after getting Stripe data
  if (existingSubscription.client_plan_id?.toString() === plan_id) {
    // This might be a billing cycle change, we'll check later
  }

  // DOWNGRADE SAFETY CHECK: Verify resource usage before downgrading
  const currentUsage = await UsageService.getClientUsage(req.user._id);

  // Check each resource limit (excluding monthly_minutes as it resets)
  const resourceChecks = {
    voice_agents:
      currentUsage.resources.voice_agents.used <= newPlan.limits.voice_agents,
    phone_numbers:
      currentUsage.resources.phone_numbers.used <= newPlan.limits.phone_numbers,
    knowledge_bases:
      currentUsage.resources.knowledge_bases.used <=
      newPlan.limits.knowledge_bases,
    functions:
      currentUsage.resources.functions.used <= newPlan.limits.functions,
    files: currentUsage.resources.files.used <= newPlan.limits.files,
  };

  // Find resources that would exceed new limits
  const exceededResources = Object.entries(resourceChecks)
    .filter(([resource, isWithinLimit]) => !isWithinLimit)
    .map(([resource]) => resource);

  if (exceededResources.length > 0) {
    const resourceMessages = exceededResources.map((resource) => {
      const current = currentUsage.resources[resource].used;
      const limit = newPlan.limits[resource];
      return `${resource.replace("_", " ")} (${current}/${limit})`;
    });

    return next(
      new AppError(
        `You currently exceed the limits for: ${resourceMessages.join(
          ", "
        )}. Please reduce your usage before downgrading.`,
        400
      )
    );
  }

  // Get the agency to validate Stripe account status
  const agency = await User.findById(newPlan.agency_id);
  if (!agency || !agency.stripeAccountId) {
    return next(new AppError("Agency Stripe account not connected", 400));
  }

  // Get the new price
  const newPrice = newPlan.prices.find((p) => p.interval === interval);
  if (!newPrice) {
    return next(new AppError("No price found for selected interval", 400));
  }

  // Get current subscription from Stripe
  const stripeSubscription = await stripe.subscriptions.retrieve(
    existingSubscription.stripe_subscription_id,
    { stripeAccount: agency.stripeAccountId }
  );

  // Get the current subscription item ID
  const currentItem = stripeSubscription.items.data[0];
  if (!currentItem) {
    return next(new AppError("No subscription items found", 400));
  }

  // Check for billing cycle changes if same plan
  if (existingSubscription.client_plan_id?.toString() === plan_id) {
    // Get current plan to find current interval
    const currentPlan = await ClientPlan.findById(
      existingSubscription.client_plan_id
    );
    if (currentPlan) {
      const currentPrice = currentPlan.prices.find(
        (p) => p.stripe_price_id === currentItem.price.id
      );
      const currentInterval = currentPrice ? currentPrice.interval : null;

      // Block if same plan AND same interval
      if (currentInterval === interval) {
        return next(
          new AppError(
            "You are already subscribed to this plan with the same billing cycle",
            400
          )
        );
      }
    }
  }

  // Update the subscription with new price
  const updatedSubscription = await stripe.subscriptions.update(
    existingSubscription.stripe_subscription_id,
    {
      items: [
        {
          id: currentItem.id,
          price: newPrice.stripe_price_id,
        },
      ],
      proration_behavior: "create_prorations", // or "always_invoice", "none"
      metadata: {
        plan_type: "client_plan",
        client_plan_id: plan_id,
        agency_id: newPlan.agency_id.toString(),
        subscriber_id: req.user._id.toString(),
        stripe_account_id: agency.stripeAccountId,
      },
    },
    { stripeAccount: agency.stripeAccountId }
  );

  // Update our database record
  await Subscription.findByIdAndUpdate(existingSubscription._id, {
    client_plan_id: plan_id,
    current_period_end: updatedSubscription.current_period_end
      ? new Date(updatedSubscription.current_period_end * 1000)
      : undefined,
  });

  // Reset monthly minutes usage to 0 and update plan limits for plan change
  await WebhookController.resetMonthlyUsageForClient(req.user._id);

  // Reassign phone numbers that were previously assigned to this client
  await WebhookController.reassignPhoneNumbersOnNewSubscription(req.user._id);

  return successResponse(
    res,
    {
      subscription: {
        id: existingSubscription._id,
        status: updatedSubscription.status,
        current_period_end: updatedSubscription.current_period_end,
        new_plan: {
          id: newPlan._id,
          name: newPlan.name,
          limits: newPlan.limits,
        },
      },
    },
    "Plan changed successfully"
  );
});

/**
 * Get the current user's active subscription (status: active, trialing, past_due)
 * GET /api/subscriptions/me
 */
exports.getMySubscription = catchAsync(async (req, res, next) => {
  // Get all subscriptions for this user, sorted by creation date (newest first)
  const subscriptions = await Subscription.find({
    client_id: req.user._id,
    status: { $in: ["active", "trialing", "past_due", "canceled"] },
  })
    .populate("agency_plan_id")
    .populate("client_plan_id")
    .sort({ createdAt: -1 }); // Sort by newest first

  if (!subscriptions || subscriptions.length === 0) {
    return successResponse(
      res,
      { isSubscribed: false, subscription: null },
      "No subscription found"
    );
  }

  // Find the most recent active subscription
  let subscription = null;

  // First, try to find an active/trialing/past_due subscription
  subscription = subscriptions.find((sub) =>
    ["active", "trialing", "past_due"].includes(sub.status)
  );

  // If no active subscription found, use the most recent one (could be canceled)
  if (!subscription) {
    subscription = subscriptions[0]; // Most recent subscription
  }
  // If current_period_end is missing, try to fetch from Stripe
  let currentPeriodEnd = subscription.current_period_end;
  if (!currentPeriodEnd && subscription.stripe_subscription_id) {
    try {
      // Find the admin user to get stripe account
      const admin = await User.findOne({ role: "admin" });
      if (admin && admin.stripeAccountId) {
        const stripeSubscription = await stripe.subscriptions.retrieve(
          subscription.stripe_subscription_id,
          { stripeAccount: admin.stripeAccountId }
        );
        currentPeriodEnd = stripeSubscription.current_period_end
          ? new Date(stripeSubscription.current_period_end * 1000)
          : null;

        // Update our database with the current_period_end
        if (currentPeriodEnd) {
          await Subscription.findByIdAndUpdate(subscription._id, {
            current_period_end: currentPeriodEnd,
          });
        }
      }
    } catch (stripeError) {
      console.error("Error fetching from Stripe:", stripeError);
      // Continue without Stripe data
    }
  }

  // Build minimal plan info
  let plan = null;
  if (subscription.agency_plan_id) {
    plan = {
      id: subscription.agency_plan_id._id,
      name: subscription.agency_plan_id.name,
      limits: subscription.agency_plan_id.limits,
      prices: subscription.agency_plan_id.prices,
    };
  } else if (subscription.client_plan_id) {
    plan = {
      id: subscription.client_plan_id._id,
      name: subscription.client_plan_id.name,
      limits: subscription.client_plan_id.limits,
      prices: subscription.client_plan_id.prices,
    };
  }

  // Determine if user is effectively subscribed (active, trialing, past_due, or scheduled for cancellation)
  const isEffectivelySubscribed =
    subscription.status === "active" ||
    subscription.status === "trialing" ||
    subscription.status === "past_due" ||
    (subscription.status === "canceled" && subscription.cancel_at_period_end);

  return successResponse(
    res,
    {
      isSubscribed: isEffectivelySubscribed,
      subscription: {
        id: subscription._id,
        status: subscription.status,
        planType: subscription.plan_type,
        current_period_end: currentPeriodEnd || null,
        trial_end: subscription.trial_end || null,
        cancel_at_period_end: subscription.cancel_at_period_end || false,
        canceled_at: subscription.canceled_at || null,
        cancellation_effective_date:
          subscription.cancellation_effective_date || null,
        plan,
      },
    },
    "Subscription retrieved successfully"
  );
});
