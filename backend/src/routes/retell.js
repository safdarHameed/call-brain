const express = require("express");
const router = express.Router();
const {
  handleRetellWebhook,
  retellWebhookHealth,
} = require("../controllers/retellController");

// Retell AI webhook endpoint for function calls
router.post("/webhook", handleRetellWebhook);

// Health check endpoint
router.get("/webhook/health", retellWebhookHealth);

module.exports = router;
