const express = require("express");
const modelsController = require("../controllers/modelsController");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// Get all supported models or models for specific provider
router.get("/", authMiddleware, modelsController.getSupportedModels);

// ✅ Remove the second route - not needed anymore

module.exports = router;
