const EmailService = require("../services/email/emailService");
const User = require("../models/user");

/**
 * Get admin email service instance (if configured)
 * Falls back to platform email service if not configured
 * @returns {Promise<EmailService|null>} EmailService instance or null
 */
async function getAdminEmailService() {
  try {
    // Find any admin user with configured email settings
    const admin = await User.findOne({
      role: "admin",
      "adminSettings.emailSettings.isConfigured": true,
    }).select(
      "+adminSettings.emailSettings.apiKey +adminSettings.emailSettings.gmailAppPassword +adminSettings.emailSettings.smtp.password"
    );

    if (!admin || !admin.adminSettings?.emailSettings?.provider) {
      return null; // Not configured, will use platform email service
    }

    const emailSettings = admin.adminSettings.emailSettings;
    const { provider, apiKey, mailgunDomain, gmailEmail, gmailAppPassword, smtp, fromEmail, fromName } = emailSettings;

    // Build config based on provider
    let config = {
      provider,
      fromEmail: fromEmail || admin.email,
      fromName: fromName || emailSettings.branding?.companyName || "CallBrain",
    };

    if (provider === "sendgrid" || provider === "mailgun") {
      config.apiKey = apiKey;
      if (provider === "mailgun") {
        config.mailgunDomain = mailgunDomain;
      }
    } else if (provider === "gmail") {
      config.email = gmailEmail;
      config.appPassword = gmailAppPassword;
    } else if (provider === "smtp") {
      config.host = smtp.host;
      config.port = smtp.port;
      config.secure = smtp.secure;
      config.username = smtp.username;
      config.password = smtp.password;
      config.email = smtp.username;
    }

    return new EmailService(config);
  } catch (error) {
    console.error("Error getting admin email service:", error);
    return null; // Fall back to platform email service
  }
}

/**
 * Get platform email configuration from environment variables
 */
function getPlatformEmailConfig() {
  // Try Gmail first
  if (process.env.GMAIL_EMAIL && process.env.GMAIL_APP_PASSWORD) {
    return {
      provider: "gmail",
      email: process.env.GMAIL_EMAIL,
      appPassword: process.env.GMAIL_APP_PASSWORD,
      fromEmail: process.env.GMAIL_EMAIL,
      fromName: process.env.SMTP_FROM_NAME || "CallBrain",
    };
  }

  // Try SendGrid next
  if (process.env.SENDGRID_API_KEY) {
    return {
      provider: "sendgrid",
      apiKey: process.env.SENDGRID_API_KEY,
      fromEmail: process.env.SENDGRID_FROM_EMAIL,
      fromName: process.env.SENDGRID_FROM_NAME || "CallBrain",
    };
  }

  // Try Generic SMTP last
  if (
    process.env.SMTP_HOST &&
    process.env.SMTP_EMAIL &&
    process.env.SMTP_PASSWORD
  ) {
    return {
      provider: "smtp",
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT) || 587,
      email: process.env.SMTP_EMAIL,
      password: process.env.SMTP_PASSWORD,
      secure: process.env.SMTP_SECURE === "true",
      fromEmail: process.env.SMTP_EMAIL,
      fromName: process.env.SMTP_FROM_NAME || "CallBrain",
    };
  }

  return null;
}

/**
 * Create and export platform email service instance
 */
const platformEmailConfig = getPlatformEmailConfig();
let platformEmailService = null;

if (platformEmailConfig) {
  platformEmailService = new EmailService(platformEmailConfig);
  console.log(
    `✅ Platform email service configured with ${platformEmailConfig.provider}`
  );
} else {
  console.log(
    "ℹ️  Platform email service not configured. Set email environment variables."
  );
}

module.exports = {
  platformEmailService,
  getPlatformEmailConfig,
  getAdminEmailService,
  EmailService,
};
