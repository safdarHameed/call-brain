const express = require("express");
const usageController = require("../controllers/usageController");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

/**
 * @route   GET /api/usage/me
 * @desc    Get current usage for authenticated client
 * @access  Private (clients only)
 */
router.get("/me", usageController.getMyUsage);

/**
 * @route   GET /api/usage/agency
 * @desc    Get usage for all clients of authenticated agency
 * @access  Private (agencies only)
 */
router.get("/agency", usageController.getAgencyUsage);

/**
 * @route   GET /api/usage/statistics
 * @desc    Get usage statistics for authenticated agency
 * @access  Private (agencies only)
 */
router.get("/statistics", usageController.getUsageStatistics);

/**
 * @route   GET /api/usage/can-make-calls
 * @desc    Check if client can make calls
 * @access  Private (clients only)
 */
router.get("/can-make-calls", usageController.canMakeCalls);

/**
 * @route   GET /api/usage/client/:clientId
 * @desc    Get usage for specific client (agency only)
 * @access  Private (agencies only)
 */
router.get("/client/:clientId", usageController.getClientUsage);

/**
 * @route   POST /api/usage/trigger-monthly-reset
 * @desc    Manually trigger monthly reset (admin only)
 * @access  Private (admin only)
 */
router.post("/trigger-monthly-reset", usageController.triggerMonthlyReset);

/**
 * @route   POST /api/usage/trigger-daily-check
 * @desc    Manually trigger daily usage check (admin only)
 * @access  Private (admin only)
 */
router.post("/trigger-daily-check", usageController.triggerDailyCheck);

module.exports = router;
