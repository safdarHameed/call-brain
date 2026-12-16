const express = require("express");
const ghlController = require("../controllers/ghlController");
const authMiddleware = require("../middleware/auth");
const authorize = require("../middleware/authorize");

const router = express.Router();

// OAuth install and callback
router.get(
  "/auth/install",
  authMiddleware,
  authorize("agency"),
  ghlController.install
);
router.get("/oauth/callback", ghlController.oauthCallback);

// Get installed locations (agency only)
router.get(
  "/installed-locations",
  authMiddleware,
  authorize("agency"),
  ghlController.getInstalledLocations
);

// Get installation status (agency only)
router.get(
  "/status",
  authMiddleware,
  authorize("agency"),
  ghlController.getInstallationStatus
);

// Custom fields (client only)
router.get(
  "/custom-fields",
  authMiddleware,
  authorize("client"),
  ghlController.getCustomFields
);
router.post(
  "/custom-fields",
  authMiddleware,
  authorize("client"),
  ghlController.createCustomField
);

// Get calendars (client only)
router.get(
  "/calendars",
  authMiddleware,
  authorize("client"),
  ghlController.getCalendars
);

// Debug and refresh
router.get(
  "/oauth/debug",
  authMiddleware,
  authorize("admin"),
  ghlController.debugTokens
);
router.post(
  "/oauth/refresh/:locationId",
  authMiddleware,
  authorize("admin", "agency"),
  ghlController.refreshByLocation
);

// VAPI webhook
router.post("/vapi/webhook", ghlController.handleWebhook);

module.exports = router;
