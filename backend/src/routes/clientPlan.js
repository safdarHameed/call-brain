const express = require("express");
const router = express.Router();
const clientPlanController = require("../controllers/clientPlanController");
const auth = require("../middleware/auth");

// Create a new client plan (agency creates plan for clients)
router.post("/", auth, clientPlanController.createClientPlan);

/**
 * List all client plans for a given agencyId (public/for clients)
 */
router.get("/agency/:agencyId", clientPlanController.listClientPlansByAgency);

// List all client plans for the authenticated agency
router.get("/", auth, clientPlanController.listClientPlans);

// List all client plans for the authenticated agency (including archived)
router.get("/all", auth, clientPlanController.listAllClientPlans);

// Reorder client plans
router.post("/reorder", auth, clientPlanController.reorderPlans);

// Get a single client plan by ID
router.get("/:id", auth, clientPlanController.getClientPlanById);

// Update a client plan (visibility settings)
router.patch("/:id", auth, clientPlanController.updateClientPlan);

// Deactivate (soft delete) a client plan
router.delete("/:id", auth, clientPlanController.deactivateClientPlan);

// Reactivate a client plan
router.patch(
  "/:id/reactivate",
  auth,
  clientPlanController.reactivateClientPlan
);

module.exports = router;
