/**
 * Webhook Routes
 * Handles incoming webhooks from various services.
 */

const express = require("express");
const WebhookController = require("../controllers/webhookController");
const verifyActiveSubscription = require("../middleware/verifyActiveSubscription");
const verifyRetellWebhookSignature = require("../middleware/verifyRetellWebhookSignature");

const router = express.Router();

/**
 * @route   POST /api/webhooks/stripe
 * @desc    Handle Stripe webhooks
 * @access  Public (called by Stripe)
 */
router.post(
  "/stripe",
  express.raw({ type: "application/json" }),
  WebhookController.handleStripeWebhook
);

/**
 * @route   POST /api/webhooks/stripe-connect
 * @desc    Handle Stripe Connect webhooks
 * @access  Public (called by Stripe)
 */
router.post(
  "/stripe-connect",
  express.raw({ type: "application/json" }),
  WebhookController.handleStripeConnectWebhook
);

/**
 * @route   POST /api/webhooks/test
 * @desc    Test webhook endpoint for development
 * @access  Public (development only)
 */
router.post(
  "/test",
  express.raw({ type: "application/json" }),
  WebhookController.testWebhook
);

/**
 * @route   POST /api/webhooks/vapi-agents
 * @desc    Handle VAPI agent webhooks (end-of-call-report)
 * @access  Public (called by VAPI)
 */
router.post(
  "/vapi-agents",
  express.json({ limit: "2mb" }),
  verifyActiveSubscription,
  WebhookController.handleVapiAgentWebhook
);

/**
 * @route   POST /api/webhooks/retell-agents
 * @desc    Handle Retell agent webhooks (call events)
 * @access  Public (called by Retell)
 */
const retellWebhookParser = express.json({
  limit: "2mb",
  verify: (req, res, buf, encoding) => {
    req.rawBody = buf.toString(encoding || "utf8");
  },
});

router.post(
  "/retell-agents",
  retellWebhookParser,
  verifyActiveSubscription,
  verifyRetellWebhookSignature,
  WebhookController.handleRetellAgentWebhook
);

module.exports = router;
