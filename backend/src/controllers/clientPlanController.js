const ClientPlan = require("../models/ClientPlan");
const User = require("../models/user");
const stripeConnectService = require("../services/stripe/stripeConnectService");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");
const catchAsync = require("../utils/catchAsync");

/**
 * Create a new ClientPlan (agency creates plan for clients, with Stripe Connect)
 * Expects: name, description, limits, prices (array), trial_days
 * prices: [{ interval: 'month', amount: Number }]
 */
exports.createClientPlan = catchAsync(async (req, res, next) => {
  const {
    name,
    description,
    limits,
    addon_credit_pricing,
    prices,
    trial_days,
    visibility,
    allowed_clients,
  } = req.body;

  if (!name || !limits || !prices || !addon_credit_pricing || trial_days < 0) {
    return next(new AppError("Invalid input", 400));
  }

  // Get agency's Stripe account ID
  const agency = await User.findById(req.user._id);
  if (!agency || !agency.stripeAccountId) {
    return next(new AppError("Agency Stripe account not connected", 400));
  }

  // Create Stripe Product (one per plan)
  const product = await stripeConnectService.createProduct(
    { name, description },
    agency.stripeAccountId
  );

  // Create Stripe Prices for each interval
  const stripePrices = [];
  for (const price of prices) {
    if (price.interval !== "month") {
      return next(new AppError("Only monthly intervals are supported", 400));
    }
    const stripePrice = await stripeConnectService.createPrice(
      {
        product: product.id,
        unit_amount: price.amount,
        currency: "usd",
        recurring: { interval: price.interval },
      },
      agency.stripeAccountId
    );
    stripePrices.push({
      interval: price.interval,
      amount: price.amount,
      stripe_price_id: stripePrice.id,
      stripe_product_id: product.id,
    });
  }

  // Create and save ClientPlan
  const plan = new ClientPlan({
    agency_id: req.user._id,
    name,
    description,
    limits,
    addon_credit_pricing,
    prices: stripePrices,
    trial_days,
    active: true,
    stripe_account_id: agency.stripeAccountId,
    visibility: visibility || "all",
    allowed_clients: visibility === "specific" ? (allowed_clients || []) : [],
  });
  await plan.save();

  return successResponse(res, plan, "Client plan created successfully", 201);
});

/**
 * List all client plans for the authenticated agency
 * Only returns plans if agency has active Stripe account
 */
exports.listClientPlans = catchAsync(async (req, res, next) => {
  const plans = await ClientPlan.find({
    agency_id: req.user._id,
    active: true,
  }).sort({ order: 1, createdAt: -1 });

  return successResponse(res, plans, "Client plans retrieved successfully");
});

/**
 * List all client plans for the authenticated agency (including archived)
 */
exports.listAllClientPlans = catchAsync(async (req, res, next) => {
  const plans = await ClientPlan.find({
    agency_id: req.user._id,
  }).sort({ order: 1, active: -1, createdAt: -1 }); // Order first, then Active, then Date

  return successResponse(res, plans, "All client plans retrieved successfully");
});

/**
 * Get a single client plan by ID (must belong to agency)
 */
exports.getClientPlanById = catchAsync(async (req, res, next) => {
  const plan = await ClientPlan.findOne({
    _id: req.params.id,
    agency_id: req.user._id,
    active: true,
  });

  if (!plan) {
    return next(new AppError("Client plan not found", 404));
  }

  return successResponse(res, plan, "Client plan retrieved successfully");
});

/**
 * Deactivate (soft delete) a client plan (must belong to agency)
 */
exports.deactivateClientPlan = catchAsync(async (req, res, next) => {
  const plan = await ClientPlan.findOneAndUpdate(
    { _id: req.params.id, agency_id: req.user._id, active: true },
    { active: false },
    { new: true }
  );

  if (!plan) {
    return next(new AppError("Client plan not found", 404));
  }

  return successResponse(res, plan, "Client plan deactivated successfully");
});

/**
 * Reactivate (restore) a client plan (must belong to agency)
 */
exports.reactivateClientPlan = catchAsync(async (req, res, next) => {
  const plan = await ClientPlan.findOneAndUpdate(
    { _id: req.params.id, agency_id: req.user._id, active: false },
    { active: true },
    { new: true }
  );

  if (!plan) {
    return next(new AppError("Client plan not found or already active", 404));
  }

  return successResponse(res, plan, "Client plan reactivated successfully");
});

/**
 * Update a client plan (visibility settings only)
 */
exports.updateClientPlan = catchAsync(async (req, res, next) => {
  const { visibility, allowed_clients } = req.body;

  const plan = await ClientPlan.findOne({
    _id: req.params.id,
    agency_id: req.user._id,
  });

  if (!plan) {
    return next(new AppError("Client plan not found", 404));
  }

  // Update visibility settings
  if (visibility !== undefined) {
    plan.visibility = visibility;
    if (visibility === "all") {
      plan.allowed_clients = [];
    }
  }
  if (allowed_clients !== undefined && visibility === "specific") {
    plan.allowed_clients = allowed_clients;
  }

  await plan.save();

  return successResponse(res, plan, "Client plan updated successfully");
});

/**
 * List all client plans for a given agencyId (public/for clients)
 * Filters based on visibility settings
 */
exports.listClientPlansByAgency = catchAsync(async (req, res, next) => {
  const { agencyId } = req.params;
  const requestingUserId = req.user?._id;

  // Fetch all active plans for this agency
  let plans = await ClientPlan.find({
    agency_id: agencyId,
    active: true,
  }).sort({ order: 1, createdAt: -1 });

  // Filter based on visibility if user is authenticated
  if (requestingUserId) {
    plans = plans.filter((plan) => {
      // If visibility is "all", show to everyone
      if (!plan.visibility || plan.visibility === "all") {
        return true;
      }
      // If visibility is "specific", only show to allowed clients
      if (plan.visibility === "specific") {
        return (
          plan.allowed_clients &&
          plan.allowed_clients.some(
            (clientId) => clientId.toString() === requestingUserId.toString()
          )
        );
      }
      return true;
    });
  } else {
    // For unauthenticated requests, only show "all" visibility plans
    plans = plans.filter(
      (plan) => !plan.visibility || plan.visibility === "all"
    );
  }

  return successResponse(res, plans, "Client plans retrieved successfully");
});

/**
 * Reorder client plans
 * Expects: plans: [{ id: String, order: Number }]
 */
exports.reorderPlans = catchAsync(async (req, res, next) => {
  const { plans } = req.body;

  if (!plans || !Array.isArray(plans)) {
    return next(new AppError("Invalid input: plans array required", 400));
  }

  // Update order for each plan
  const updatePromises = plans.map(async (planItem) => {
    return ClientPlan.findOneAndUpdate(
      { _id: planItem.id, agency_id: req.user._id },
      { order: planItem.order }
    );
  });

  await Promise.all(updatePromises);

  return successResponse(res, null, "Plans reordered successfully");
});
