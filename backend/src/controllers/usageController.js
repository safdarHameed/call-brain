const UsageService = require("../services/usageService");
const CronService = require("../services/cronService");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");

/**
 * Get current usage for the authenticated client
 * GET /api/usage/me
 */
exports.getMyUsage = catchAsync(async (req, res, next) => {
  const usage = await UsageService.getClientUsage(req.user._id);

  return successResponse(res, usage, "Usage retrieved successfully");
});

/**
 * Get usage for all clients of the authenticated agency
 * GET /api/usage/agency
 */
exports.getAgencyUsage = catchAsync(async (req, res, next) => {
  const { billing_period } = req.query;

  if (req.user.role !== "agency") {
    return next(new AppError("Only agencies can access agency usage", 403));
  }

  const usage = await UsageService.getAgencyUsage(req.user._id, billing_period);

  return successResponse(res, usage, "Agency usage retrieved successfully");
});

/**
 * Get usage statistics for the authenticated agency
 * GET /api/usage/statistics
 */
exports.getUsageStatistics = catchAsync(async (req, res, next) => {
  if (req.user.role !== "agency") {
    return next(new AppError("Only agencies can access usage statistics", 403));
  }

  const stats = await UsageService.getUsageStatistics(req.user._id);

  return successResponse(res, stats, "Usage statistics retrieved successfully");
});

/**
 * Check if client can make calls
 * GET /api/usage/can-make-calls
 */
exports.canMakeCalls = catchAsync(async (req, res, next) => {
  if (req.user.role !== "client") {
    return next(new AppError("Only clients can check call permissions", 403));
  }

  const result = await UsageService.canClientMakeCalls(req.user._id);

  return successResponse(res, result, "Call permission check completed");
});

/**
 * Get usage for a specific client (agency only)
 * GET /api/usage/client/:clientId
 */
exports.getClientUsage = catchAsync(async (req, res, next) => {
  if (req.user.role !== "agency") {
    return next(new AppError("Only agencies can access client usage", 403));
  }

  const { clientId } = req.params;
  const usage = await UsageService.getClientUsage(clientId);

  return successResponse(res, usage, "Client usage retrieved successfully");
});

/**
 * Manually trigger monthly reset (admin only, for testing)
 * POST /api/usage/trigger-monthly-reset
 */
exports.triggerMonthlyReset = catchAsync(async (req, res, next) => {
  if (req.user.role !== "admin") {
    return next(new AppError("Only admins can trigger monthly reset", 403));
  }

  const { billing_period } = req.body;
  const result = await CronService.triggerMonthlyReset(billing_period);

  return successResponse(res, result, "Monthly reset triggered successfully");
});

/**
 * Manually trigger daily usage check (admin only, for testing)
 * POST /api/usage/trigger-daily-check
 */
exports.triggerDailyCheck = catchAsync(async (req, res, next) => {
  if (req.user.role !== "admin") {
    return next(new AppError("Only admins can trigger daily check", 403));
  }

  const result = await CronService.triggerDailyUsageCheck();

  return successResponse(
    res,
    result,
    "Daily usage check triggered successfully"
  );
});
