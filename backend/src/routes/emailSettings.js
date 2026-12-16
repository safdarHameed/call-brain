/**
 * Email Settings Routes
 * Routes for agency email provider configuration and branding
 */

const express = require("express");
const router = express.Router();
const emailSettingsController = require("../controllers/emailSettingsController");
const authMiddleware = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { logoUpload } = require("../middleware/multer");

// All routes require authentication and agency role
router.use(authMiddleware);
router.use(authorize("agency"));

// Get email settings
router.get("/", emailSettingsController.getEmailSettings);

// Update email settings
router.put("/", emailSettingsController.updateEmailSettings);

// Verify provider credentials
router.post("/verify", emailSettingsController.verifyProvider);

// Send test email
router.post("/test", emailSettingsController.sendTest);

// Preview email template
router.get("/preview", emailSettingsController.previewEmail);

// Upload email logo
router.post(
  "/logo",
  logoUpload.single("logo"),
  emailSettingsController.uploadLogo
);

// Reset email settings
router.delete("/", emailSettingsController.resetEmailSettings);

module.exports = router;
