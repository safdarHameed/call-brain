const express = require("express");
const router = express.Router();
const callListController = require("../controllers/callListController");
const authMiddleware = require("../middleware/auth");

// GET /call-list/:agentId - Get call list for an agent (only if owned by user)
router.get("/:agentId", authMiddleware, callListController.getCallList);

module.exports = router;
