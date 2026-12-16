const express = require("express");
const router = express.Router();
const UsageEnforcementController = require("../controllers/usageEnforcementController");
const authMiddleware = require("../middleware/auth");
const authorizeAdmin = require("../middleware/authorizeAdmin");

// Apply authentication middleware to all routes
router.use(authMiddleware);

// Admin routes for usage enforcement
router.get(
  "/status",
  authorizeAdmin,
  UsageEnforcementController.getEnforcementStatus
);

router.get(
  "/agency-stats",
  authorizeAdmin,
  UsageEnforcementController.getAgencyStatistics
);

router.post(
  "/manual",
  authorizeAdmin,
  UsageEnforcementController.manualEnforcement
);

// Agency routes for usage enforcement
router.get(
  "/client-status",
  UsageEnforcementController.getClientEnforcementStatus
);

router.get(
  "/clients-status",
  UsageEnforcementController.getAgencyClientsEnforcementStatus
);

module.exports = router;
