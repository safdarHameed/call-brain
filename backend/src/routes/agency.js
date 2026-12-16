const express = require("express");
const router = express.Router();
const agencyController = require("../controllers/agencyController");
const authMiddleware = require("../middleware/auth");
const agencyClientLimit = require("../middleware/subscriptionLimit");
const { upload, faviconUpload, logoUpload } = require("../middleware/multer");
const {
  validateClientRegistration,
  checkValidationErrors,
} = require("../utils/sanitizer");

// Public route for domain-based whitelabel lookup
router.get("/whitelabel/:domain", agencyController.getWhitelabelByDomain);

// Public routes for invitation acceptance (no auth required)
router.get(
  "/verify-invitation/:token",
  agencyController.verifyInvitationToken
);
router.post(
  "/accept-invitation/:token",
  agencyController.acceptInvitation
);

// Public routes for client password reset (no auth required)
router.post(
  "/forgot-password",
  agencyController.clientForgotPassword
);
router.post(
  "/reset-password/:token",
  agencyController.clientResetPassword
);

// Apply authentication middleware to all other routes
router.use(authMiddleware);

router.get("/branding", agencyController.getAgencyBranding);
router.put("/branding", agencyController.updateAgencyBranding);

// Favicon upload route
router.post(
  "/favicon/upload",
  faviconUpload.single("favicon"),
  agencyController.uploadFavicon
);

// Logo upload route
router.post(
  "/logo/upload",
  logoUpload.single("logo"),
  agencyController.uploadLogo
);

// Domain verification routes (require authentication)
router.post("/verify-domain", agencyController.verifyDomainOwnership);
router.post(
  "/complete-domain-verification",
  agencyController.completeDomainVerification
);

// Agency statistics
router.get("/stats", agencyController.getAgencyStats);

// Agency settings routes
router.get("/settings", agencyController.getSettings);
router.put("/settings", agencyController.updateSettings);
router.put("/settings/elevenlabs", agencyController.updateElevenLabsSetting);

// Client management routes
router.get("/clients", agencyController.getClients);

// Agency creates a new client directly
router.post(
  "/clients",
  agencyClientLimit,
  validateClientRegistration,
  checkValidationErrors,
  agencyController.createClient
);

// Agency deletes a client
router.delete("/clients/:clientId", agencyController.deleteClient);

// Agency updates a client's locationId
router.put(
  "/clients/:clientId/locationId",
  agencyController.updateClientLocationId
);

// Agency toggles a client's activation status
router.patch(
  "/clients/:clientId/status",
  agencyController.toggleClientStatus
);

// Agency resends invitation email to a client
router.post(
  "/clients/:clientId/resend-invitation",
  agencyController.resendClientInvitation
);

// Import agents routes
const ImportController = require("../controllers/importController");

router.get(
  "/clients/:clientId/importable-agents",
  ImportController.getImportableAgents
);

router.post("/clients/:clientId/import-agent", ImportController.importAgent);

module.exports = router;
