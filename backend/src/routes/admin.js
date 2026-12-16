const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");
const adminEmailSettingsController = require("../controllers/adminEmailSettingsController");
const adminWebhookSettingsController = require("../controllers/adminWebhookSettingsController");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { logoUpload } = require("../middleware/multer");

// Apply authentication and admin authorization to all routes
router.use(auth);
router.use(authorize("admin"));

// Dashboard stats
router.get("/dashboard/stats", adminController.getDashboardStats);

// Plan distribution
router.get("/plans/distribution", adminController.getPlanDistribution);

// Agency management routes
router.get("/agencies", adminController.getAllAgencies);
router.get("/agencies/:agencyId/clients", adminController.getAgencyClients);
router.patch("/agencies/:agencyId/status", adminController.toggleAgencyStatus);

// User management routes
router.get("/users/stats", adminController.getUserStats);
router.get("/users", adminController.getAllUsers);
router.post("/users", adminController.createUser);
router.get("/users/:userId", adminController.getUserDetails);
router.put("/users/:userId", adminController.updateUser);
router.put("/users/:userId/status", adminController.updateUserStatus);
router.post("/users/:userId/reset-password", adminController.resetUserPassword);
router.delete("/users/:userId", adminController.deleteUser);

// Bulk operations
router.post("/users/bulk-activate", adminController.bulkActivateUsers);
router.post("/users/bulk-deactivate", adminController.bulkDeactivateUsers);

// Email settings routes
router.get("/email-settings", adminEmailSettingsController.getEmailSettings);
router.put("/email-settings", adminEmailSettingsController.updateEmailSettings);
router.post(
  "/email-settings/verify",
  adminEmailSettingsController.verifyProvider
);
router.post("/email-settings/test", adminEmailSettingsController.sendTest);
router.get(
  "/email-settings/preview",
  adminEmailSettingsController.previewEmail
);
router.post(
  "/email-settings/logo",
  logoUpload.single("logo"),
  adminEmailSettingsController.uploadLogo
);
router.delete(
  "/email-settings",
  adminEmailSettingsController.resetEmailSettings
);

// Webhook settings routes
router.get(
  "/webhook-settings",
  adminWebhookSettingsController.getWebhookSettings
);
router.put(
  "/webhook-settings",
  adminWebhookSettingsController.updateWebhookSettings
);
router.post(
  "/webhook-settings/test",
  adminWebhookSettingsController.testWebhook
);

module.exports = router;
