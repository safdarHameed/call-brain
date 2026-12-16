const express = require("express");
const router = express.Router();
const {
  purchaseCredits,
  getCreditBalance,
  getPurchaseHistory,
  calculateCredits,
  getAutoRechargeSettings,
  updateAutoRechargeSettings,
} = require("../controllers/creditPurchaseController");
const authMiddleware = require("../middleware/auth");
const { restrictBillingForDeveloper } = require("../middleware/teamMemberAuth");

// Apply authentication middleware to all routes
router.use(authMiddleware);

// Purchase credits with saved card (restricted for developers)
// POST /api/credits/purchase
router.post("/purchase", restrictBillingForDeveloper, purchaseCredits);

// Get user's credit balance (read-only, allowed for developers)
// GET /api/credits/balance
router.get("/balance", getCreditBalance);

// Get user's purchase history (read-only, allowed for developers)
// GET /api/credits/history
router.get("/history", getPurchaseHistory);

// Calculate credits for a dollar amount (preview, allowed for developers)
// POST /api/credits/calculate
router.post("/calculate", calculateCredits);

// Get auto-recharge settings (read-only, allowed for developers)
// GET /api/credits/auto-recharge
router.get("/auto-recharge", getAutoRechargeSettings);

// Update auto-recharge settings (restricted for developers)
// PUT /api/credits/auto-recharge
router.put("/auto-recharge", restrictBillingForDeveloper, updateAutoRechargeSettings);

module.exports = router;
