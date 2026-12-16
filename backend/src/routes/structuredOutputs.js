const express = require("express");
const router = express.Router();
const structuredOutputsController = require("../controllers/structuredOutputsController");
const authMiddleware = require("../middleware/auth");
const agencyAccessControl = require("../middleware/agencyAccessControl");

// Apply authentication middleware to all routes
router.use(authMiddleware);
router.use(agencyAccessControl);

// Structured Output CRUD operations
router.get("/", structuredOutputsController.listStructuredOutputs);
router.get("/:id", structuredOutputsController.getStructuredOutput);
router.post("/", structuredOutputsController.createStructuredOutput);
router.patch("/:id", structuredOutputsController.updateStructuredOutput);
router.delete("/:id", structuredOutputsController.deleteStructuredOutput);

module.exports = router;

