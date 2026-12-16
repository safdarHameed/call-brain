const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const domainDetection = require("../middleware/domainDetection");
const {
  validateClientRegistration,
  validateEmail,
  validatePassword,
  checkValidationErrors,
} = require("../utils/sanitizer");

// Public registration for agency/whitelabel
router.post(
  "/register",
  validateClientRegistration,
  // checkValidationErrors,
  authController.register
);

// Protected registration for client (agency only)
router.post(
  "/register/client",
  authMiddleware,
  validateClientRegistration,
  checkValidationErrors,
  authController.registerClient
);

// Login with domain detection
router.post(
  "/login",
  domainDetection,
  validateEmail,
  validatePassword,
  // checkValidationErrors,
  authController.login
);

// Get current user info (verify token)
router.get("/me", authMiddleware, authController.verifyToken);

// Change password (requires authentication)
router.put("/change-password", authMiddleware, authController.changePassword);

// Email verification routes
router.get("/verify-email/:token", authController.verifyEmail);
router.post("/resend-verification", authController.resendVerification);

// Password reset routes
router.post(
  "/forgot-password",
  validateEmail,
  checkValidationErrors,
  authController.forgotPassword
);
router.post(
  "/reset-password/:token",
  validatePassword,
  checkValidationErrors,
  authController.resetPassword
);

// Test email with platform email service (admin only)
router.post("/test-email", authMiddleware, authorize("admin"), async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email address is required" });
    }

    // Import platform email service
    const { platformEmailService } = require("../config/emailConfig");

    if (!platformEmailService) {
      return res.status(500).json({
        error:
          "Platform email service not configured. Please set email environment variables.",
      });
    }

    // Send test email using platform service
    const result = await platformEmailService.sendTestEmail({
      toEmail: email,
      fromEmail: platformEmailService.config.fromEmail,
      fromName: platformEmailService.config.fromName,
    });

    if (result.success) {
      res.json({
        success: true,
        message: `Test email sent successfully via ${platformEmailService.provider}!`,
        messageId: result.messageId,
        provider: platformEmailService.provider,
      });
    } else {
      res.status(500).json({
        error: "Failed to send test email",
        details: result.error,
      });
    }
  } catch (error) {
    console.error("Test email error:", error);
    res.status(500).json({
      error: "Internal server error",
      details: error.message,
    });
  }
});

module.exports = router;
