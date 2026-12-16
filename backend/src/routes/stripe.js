/**
 * Stripe Routes
 * Handles Stripe Connect Standard OAuth and payment-related endpoints.
 */

const express = require("express");
const StripeController = require("../controllers/stripeController");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { restrictBillingForDeveloper } = require("../middleware/teamMemberAuth");

const router = express.Router();

/**
 * @route   POST /api/stripe/connect
 * @desc    Initiate Stripe Connect OAuth
 * @access  Private (Admin, Agency) - Restricted for developers
 */
router.post(
  "/connect",
  auth,
  authorize("admin", "agency"),
  restrictBillingForDeveloper,
  StripeController.connectStripeAccount
);

/**
 * @route   GET /api/stripe/oauth/callback
 * @desc    Handle Stripe Connect OAuth callback
 * @access  Public (called by Stripe)
 */
router.get("/oauth/callback", StripeController.handleOAuthCallback);

/**
 * @route   GET /api/stripe/account-status
 * @desc    Get current Stripe Connect account status
 * @access  Private (Admin, Agency) - Read-only, allowed for developers
 */
router.get(
  "/account-status",
  auth,
  authorize("admin", "agency"),
  StripeController.getAccountStatus
);

/**
 * @route   GET /api/stripe/check-active-subscriptions
 * @desc    Check if user has active subscriptions that would prevent disconnect
 * @access  Private (Admin, Agency) - Read-only, allowed for developers
 */
router.get(
  "/check-active-subscriptions",
  auth,
  authorize("admin", "agency"),
  StripeController.checkActiveSubscriptions
);

/**
 * @route   POST /api/stripe/disconnect
 * @desc    Disconnect Stripe Connect account via OAuth deauthorization
 * @access  Private (Admin, Agency) - Restricted for developers
 */
router.post(
  "/disconnect",
  auth,
  authorize("admin", "agency"),
  restrictBillingForDeveloper,
  StripeController.disconnectAccount
);

module.exports = router;
