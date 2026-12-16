const express = require("express");
const router = express.Router();
const functionsController = require("../controllers/functionsController");
const authMiddleware = require("../middleware/auth");
const agencyAccessControl = require("../middleware/agencyAccessControl");
const { functionLimit } = require("../middleware/clientPlanLimit");

// Apply authentication middleware to all routes
router.use(authMiddleware);
router.use(agencyAccessControl);

// List all functions
router.get("/", functionsController.listFunctions);

// Get a single function
router.get("/:id", functionsController.getFunction);

// Create a new function
router.post("/", functionLimit, functionsController.createFunction);

// Update a function
router.patch("/:id", functionsController.updateFunction);

// Delete a function
router.delete("/:id", functionsController.deleteFunction);

module.exports = router;
