const express = require("express");
const router = express.Router();
const clientController = require("../controllers/clientController");
const authMiddleware = require("../middleware/auth");
const authorize = require("../middleware/authorize");

// Apply authentication middleware to all routes
router.use(authMiddleware);

// Client settings
router.get("/settings", clientController.getSettings);
router.put("/settings", clientController.updateSettings);
// Calendar settings
router.put("/settings/calendar", clientController.updateCalendarSettings);

// Agency information
router.get("/agency-info", clientController.getAgencyInfo);

// Twilio credentials
router.post("/test-twilio", clientController.testTwilioCredentials);
router.delete("/settings/twilio", clientController.removeTwilioCredentials);

// Agency management of clients (agency only)
router.put(
  "/change-password",
  authorize("agency"),
  clientController.changeClientPassword
);

module.exports = router;
