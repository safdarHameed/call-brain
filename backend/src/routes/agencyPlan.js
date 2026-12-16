const express = require("express");
const router = express.Router();
const agencyPlanController = require("../controllers/agencyPlanController");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");

// Public: List all active agency plans (for agencies & clients)
router.get("/public", agencyPlanController.listPublicAgencyPlans);

// Create a new agency plan (admin only)
router.post(
  "/",
  auth,
  authorize("admin"),
  agencyPlanController.createAgencyPlan
);

// List all agency plans (admin only)
router.get("/", auth, authorize("admin"), agencyPlanController.listAgencyPlans);

// List all agency plans (admin only, including archived)
router.get(
  "/all",
  auth,
  authorize("admin"),
  agencyPlanController.listAllAgencyPlans
);

// Get a single agency plan by ID (admin only)
router.get(
  "/:id",
  auth,
  authorize("admin"),
  agencyPlanController.getAgencyPlanById
);

// Update an agency plan (admin only)
router.patch(
  "/:id",
  auth,
  authorize("admin"),
  agencyPlanController.updateAgencyPlan
);

// Deactivate (soft delete) an agency plan (admin only)
router.delete(
  "/:id",
  auth,
  authorize("admin"),
  agencyPlanController.deactivateAgencyPlan
);

// Reactivate an agency plan (admin only)
router.patch(
  "/:id/reactivate",
  auth,
  authorize("admin"),
  agencyPlanController.reactivateAgencyPlan
);

// Reorder agency plans (admin only)
router.post(
  "/reorder",
  auth,
  authorize("admin"),
  agencyPlanController.reorderPlans
);

module.exports = router;
