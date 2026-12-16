const express = require("express");
const router = express.Router();
const agentsController = require("../controllers/agentsController");
const authMiddleware = require("../middleware/auth");
const agencyAccessControl = require("../middleware/agencyAccessControl");
const { voiceAgentLimit } = require("../middleware/clientPlanLimit");

// Apply authentication middleware to all routes
router.use(authMiddleware);
router.use(agencyAccessControl);

// Agent CRUD operations
router.get("/", agentsController.listAgents);
router.get("/:id", agentsController.getAgent);
router.post("/", voiceAgentLimit, agentsController.createAgent);
router.patch("/:id", agentsController.updateAgent);
router.delete("/:id", agentsController.deleteAgent);

// Knowledge base assignment operations
router.get("/:id/knowledge-bases", agentsController.listAgentKnowledgeBases);

router.post(
  "/:id/knowledge-bases/:knowledgeBaseId",
  agentsController.assignKnowledgeBase
);

router.delete(
  "/:id/knowledge-bases/:knowledgeBaseId",
  agentsController.unassignKnowledgeBase
);

module.exports = router;
