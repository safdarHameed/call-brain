const express = require("express");
const router = express.Router();
const knowledgeBasesController = require("../controllers/knowledgeBasesController");
const authMiddleware = require("../middleware/auth");
const agencyAccessControl = require("../middleware/agencyAccessControl");
const { knowledgeBaseLimit } = require("../middleware/clientPlanLimit");

// Apply authentication middleware to all routes
router.use(authMiddleware);
router.use(agencyAccessControl);

// List all knowledge bases
router.get("/", knowledgeBasesController.listKnowledgeBases);

// Get a single knowledge base
router.get("/:id", knowledgeBasesController.getKnowledgeBase);

// Create a new knowledge base
router.post(
  "/",
  knowledgeBaseLimit,
  knowledgeBasesController.createKnowledgeBase
);

// Update a knowledge base
router.patch("/:id", knowledgeBasesController.updateKnowledgeBase);

// Retell: add sources to a knowledge base
router.post("/:id/sources", knowledgeBasesController.addKnowledgeBaseSources);

// Retell: delete a specific source from a knowledge base
router.delete(
  "/:id/sources/:sourceId",
  knowledgeBasesController.deleteKnowledgeBaseSource
);

// Delete a knowledge base
router.delete("/:id", knowledgeBasesController.deleteKnowledgeBase);

module.exports = router;
