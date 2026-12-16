const AgencyPlan = require("../models/AgencyPlan");
const stripeConnectService = require("../services/stripe/stripeConnectService");
const User = require("../models/user");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");
const catchAsync = require("../utils/catchAsync");

/**
 * Create a new AgencyPlan (admin creates plan for agencies, with Stripe)
 * Expects: name, description, limits, prices (array), trial_days
 * prices: [{ interval: 'month', amount: Number }]
 */
exports.createAgencyPlan = catchAsync(async (req, res, next) => {
  const { name, description, limits, prices, trial_days, visibility, allowed_agencies } = req.body;

  if (
    !name ||
    !limits ||
    !prices ||
    !Array.isArray(prices) ||
    prices.length === 0 ||
    trial_days < 0
  ) {
    return next(new AppError("Invalid input", 400));
  }

  // Get admin's Stripe account ID
  const admin = await User.findById(req.user._id);
  if (!admin || !admin.stripeAccountId) {
    return next(new AppError("Admin Stripe account not connected", 400));
  }

  // Create Stripe Product on admin's connected account
  const product = await stripeConnectService.createProduct(
    { name, description },
    admin.stripeAccountId
  );

  // Create Stripe Prices for each interval
  const stripePrices = [];
  for (const price of prices) {
    if (price.interval !== "month" || typeof price.amount !== "number") {
      return next(
        new AppError(
          "Each price must have interval ('month') and amount (Number)",
          400
        )
      );
    }
    const stripePrice = await stripeConnectService.createPrice(
      {
        product: product.id,
        unit_amount: price.amount,
        currency: "usd",
        recurring: { interval: price.interval },
      },
      admin.stripeAccountId
    );
    stripePrices.push({
      interval: price.interval,
      amount: price.amount,
      stripe_price_id: stripePrice.id,
      stripe_product_id: product.id,
    });
  }

  // Create and save AgencyPlan
  const plan = new AgencyPlan({
    name,
    description,
    limits,
    stripe_product_id: product.id,
    prices: stripePrices,
    trial_days,
    active: true,
    owner: admin._id,
    stripe_account_id: admin.stripeAccountId,
    visibility: visibility || "all",
    allowed_agencies: visibility === "specific" ? (allowed_agencies || []) : [],
  });
  await plan.save();

  return successResponse(res, plan, "Agency plan created successfully", 201);
});

/**
 * List all agency plans (admin only)
 */
exports.listAgencyPlans = catchAsync(async (req, res, next) => {
  const plans = await AgencyPlan.find({ active: true });
  return successResponse(res, plans, "Agency plans retrieved successfully");
});

/**
 * List all agency plans (admin only, including archived)
 */
exports.listAllAgencyPlans = catchAsync(async (req, res, next) => {
  const plans = await AgencyPlan.find({}).sort({ order: 1, active: -1, createdAt: -1 });
  return successResponse(res, plans, "All agency plans retrieved successfully");
});

/**
 * Get a single agency plan by ID (admin only)
 */
exports.getAgencyPlanById = catchAsync(async (req, res, next) => {
  const plan = await AgencyPlan.findOne({
    _id: req.params.id,
    active: true,
  });

  if (!plan) {
    return next(new AppError("Agency plan not found", 404));
  }

  return successResponse(res, plan, "Agency plan retrieved successfully");
});

/**
 * Deactivate (soft delete) an agency plan (admin only)
 */
exports.deactivateAgencyPlan = catchAsync(async (req, res, next) => {
  const plan = await AgencyPlan.findOneAndUpdate(
    { _id: req.params.id, active: true },
    { active: false },
    { new: true }
  );

  if (!plan) {
    return next(new AppError("Agency plan not found", 404));
  }

  return successResponse(res, plan, "Agency plan deactivated successfully");
});

/**
 * Reactivate (restore) an agency plan (admin only)
 */
exports.reactivateAgencyPlan = catchAsync(async (req, res, next) => {
  const plan = await AgencyPlan.findOneAndUpdate(
    { _id: req.params.id, active: false },
    { active: true },
    { new: true }
  );

  if (!plan) {
    return next(new AppError("Agency plan not found or already active", 404));
  }

  return successResponse(res, plan, "Agency plan reactivated successfully");
});

/**
 * Update an agency plan (admin only)
 * Can update: name, description, limits, trial_days, visibility, allowed_agencies
 * Note: Prices cannot be updated after creation (Stripe limitation)
 */
exports.updateAgencyPlan = catchAsync(async (req, res, next) => {
  const { name, description, limits, trial_days, visibility, allowed_agencies } = req.body;

  const plan = await AgencyPlan.findById(req.params.id);
  
  if (!plan) {
    return next(new AppError("Agency plan not found", 404));
  }

  // Update fields if provided
  if (name !== undefined) plan.name = name;
  if (description !== undefined) plan.description = description;
  if (limits !== undefined) plan.limits = limits;
  if (trial_days !== undefined) plan.trial_days = trial_days;
  if (visibility !== undefined) {
    plan.visibility = visibility;
    // Clear allowed_agencies if switching to "all"
    if (visibility === "all") {
      plan.allowed_agencies = [];
    }
  }
  if (allowed_agencies !== undefined && visibility === "specific") {
    plan.allowed_agencies = allowed_agencies;
  }

  await plan.save();

  return successResponse(res, plan, "Agency plan updated successfully");
});

/**
 * List all active agency plans (public/for agencies & clients)
 * Filters based on visibility settings - only shows plans the agency is allowed to see
 */
exports.listPublicAgencyPlans = catchAsync(async (req, res, next) => {
  // Find the admin user with a connected Stripe account
  const admin = await User.findOne({
    role: "admin",
    stripeAccountId: { $exists: true, $ne: null },
  });

  if (!admin) {
    return next(
      new AppError("No admin with connected Stripe account found", 404)
    );
  }

  // Get the requesting user's ID (if authenticated)
  const requestingUserId = req.user?._id;

  // Build query for plans
  const query = {
    active: true,
    owner: admin._id,
    stripe_account_id: admin.stripeAccountId,
  };

  // Fetch all matching plans first
  let plans = await AgencyPlan.find(query).sort({ order: 1, createdAt: -1 });

  // Filter based on visibility if user is authenticated
  if (requestingUserId) {
    plans = plans.filter((plan) => {
      // If visibility is "all", show to everyone
      if (!plan.visibility || plan.visibility === "all") {
        return true;
      }
      // If visibility is "specific", only show to allowed agencies
      if (plan.visibility === "specific") {
        return (
          plan.allowed_agencies &&
          plan.allowed_agencies.some(
            (agencyId) => agencyId.toString() === requestingUserId.toString()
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

  return successResponse(
    res,
    plans,
    "Public agency plans retrieved successfully"
  );
});

/**
 * Reorder agency plans (admin only)
 * Expects: [{ id: "planId", order: 0 }, { id: "planId2", order: 1 }]
 */
exports.reorderPlans = catchAsync(async (req, res, next) => {
  const { plans } = req.body;

  if (!plans || !Array.isArray(plans)) {
    return next(new AppError("Invalid input: plans array required", 400));
  }

  // Update logic: parallel updates
  const updatePromises = plans.map((item) => {
    if (!item.id || typeof item.order !== "number") return Promise.resolve();
    return AgencyPlan.findByIdAndUpdate(item.id, { order: item.order });
  });

  await Promise.all(updatePromises);

  return successResponse(res, null, "Agency plans reordered successfully");
});
