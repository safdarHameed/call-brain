const express = require("express");
const router = express.Router();
const analyticsController = require("../controllers/analyticsController");
const authMiddleware = require("../middleware/auth");
const authorize = require("../middleware/authorize");

// Apply authentication middleware to all routes
router.use(authMiddleware);

/**
 * @route GET /api/v1/analytics/client
 * @desc Get analytics for client
 * @access Private (Client only)
 * @param {string} start - Start date in ISO format (required)
 * @param {string} end - End date in ISO format (required)
 * @param {string} step - Time step (optional, default: "day")
 * @param {string} timezone - Timezone (optional, default: "UTC")
 */
router.get(
  "/client",
  authorize("client"),                                                     
  analyticsController.getClientAnalytics
);

// router.get(
//   "/agency",
//   authorize("agency"),
//   analyticsController.getAgencyAnalytics
// );

/**
 * @route GET /api/v1/analytics/client/assistant/:assistantId
 * @desc Get analytics for specific assistant (client only)
 * @access Private (Client only)
 * @param {string} assistantId - Assistant ID (required)
 * @param {string} start - Start date in ISO format (required)
 * @param {string} end - End date in ISO format (required)
 * @param {string} step - Time step (optional, default: "day")
 * @param {string} timezone - Timezone (optional, default: "UTC")
 */
router.get(
  "/client/assistant/:assistantId",
  authorize("client"),
  analyticsController.getClientAssistantAnalytics
);

module.exports = router;
