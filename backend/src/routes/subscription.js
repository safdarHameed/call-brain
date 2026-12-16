const express = require("express");
const router = express.Router();
const subscriptionController = require("../controllers/subscriptionController");
const auth = require("../middleware/auth");
const { restrictBillingForDeveloper } = require("../middleware/teamMemberAuth");

/**
 * Create checkout session for new subscription
 * Restricted for developer team members
 */
router.post(
  "/create-checkout-session",
  auth,
  restrictBillingForDeveloper,
  subscriptionController.createCheckoutSession
);

/**
 * Get the current user's active subscription (status: active, trialing, past_due)
 * Developers can view subscription status (read-only)
 */
router.get("/me", auth, subscriptionController.getMySubscription);

/**
 * Route to create customer portal session for subscription management
 * Restricted for developer team members
 */
router.post(
  "/customer-portal",
  auth,
  restrictBillingForDeveloper,
  subscriptionController.createCustomerPortalSession
);

/**
 * Change agency plan (upgrade/downgrade)
 * Restricted for developer team members
 */
router.post(
  "/change-plan",
  auth,
  restrictBillingForDeveloper,
  subscriptionController.changeAgencyPlan
);

/**
 * Change client plan (upgrade/downgrade)
 * Restricted for developer team members
 */
router.post(
  "/change-client-plan",
  auth,
  restrictBillingForDeveloper,
  subscriptionController.changeClientPlan
);

module.exports = router;
