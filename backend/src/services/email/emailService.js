const sendGridService = require("./sendGridService");
const genericSmtpService = require("./genericSmtpService");
const gmailSmtpService = require("./gmailSmtpService");

class EmailService {
  constructor(config = null) {
    this.provider = config?.provider || null;
    this.config = config || null;

    // Configure the specific provider if config is provided
    if (config) {
      this.configure(config.provider, config);
    }
  }

  /**
   * Configure email service with provider and settings
   * @param {string} provider - Email provider ('sendgrid', 'smtp', or 'gmail')
   * @param {Object} config - Provider configuration
   */
  configure(provider, config) {
    this.provider = provider;
    this.config = config;

    // Configure the specific provider
    if (provider === "sendgrid") {
      return sendGridService.configure(config.apiKey);
    } else if (provider === "smtp") {
      return genericSmtpService.configure(config);
    } else if (provider === "gmail") {
      return gmailSmtpService.configure(config);
    } else {
      return { success: false, error: "Unsupported email provider" };
    }
  }

  /**
   * Validate provider configuration
   * @param {string} provider - Email provider
   * @param {Object} config - Provider configuration
   */
  async validateConfig(provider, config) {
    if (provider === "sendgrid") {
      return await sendGridService.validateApiKey(config.apiKey);
    } else if (provider === "smtp") {
      return await genericSmtpService.validateConfig(config);
    } else if (provider === "gmail") {
      return await gmailSmtpService.validateConfig(config);
    } else {
      return { success: false, error: "Unsupported email provider" };
    }
  }

  /**
   * Send email using configured provider
   * @param {Object} emailData - Email data
   */
  async sendEmail(emailData) {
    if (!this.provider || !this.config) {
      throw new Error(
        "Email service not configured. Please configure provider first."
      );
    }

    if (this.provider === "sendgrid") {
      return await sendGridService.sendEmail(emailData);
    } else if (this.provider === "smtp") {
      return await genericSmtpService.sendEmail(emailData);
    } else if (this.provider === "gmail") {
      return await gmailSmtpService.sendEmail(emailData);
    } else {
      throw new Error("Unsupported email provider");
    }
  }

  /**
   * Send invitation email
   * @param {Object} invitationData - Invitation data
   */
  async sendInvitation(invitationData) {
    if (!this.provider || !this.config) {
      throw new Error(
        "Email service not configured. Please configure provider first."
      );
    }

    if (this.provider === "sendgrid") {
      return await sendGridService.sendInvitation(invitationData);
    } else if (this.provider === "smtp") {
      return await genericSmtpService.sendInvitation(invitationData);
    } else if (this.provider === "gmail") {
      return await gmailSmtpService.sendInvitation(invitationData);
    } else {
      throw new Error("Unsupported email provider");
    }
  }

  /**
   * Send password reset email
   * @param {Object} resetData - Password reset data
   */
  async sendPasswordReset(resetData) {
    if (!this.provider || !this.config) {
      throw new Error(
        "Email service not configured. Please configure provider first."
      );
    }

    if (this.provider === "sendgrid") {
      return await sendGridService.sendPasswordReset(resetData);
    } else if (this.provider === "smtp") {
      return await genericSmtpService.sendPasswordReset(resetData);
    } else if (this.provider === "gmail") {
      return await gmailSmtpService.sendPasswordReset(resetData);
    } else {
      throw new Error("Unsupported email provider");
    }
  }

  /**
   * Send test email
   * @param {Object} testData - Test email data
   */
  async sendTestEmail(testData) {
    if (!this.provider || !this.config) {
      throw new Error(
        "Email service not configured. Please configure provider first."
      );
    }

    if (this.provider === "sendgrid") {
      return await sendGridService.sendTestEmail(testData);
    } else if (this.provider === "smtp") {
      return await genericSmtpService.sendTestEmail(testData);
    } else if (this.provider === "gmail") {
      return await gmailSmtpService.sendTestEmail(testData);
    } else {
      throw new Error("Unsupported email provider");
    }
  }

  /**
   * Send email verification
   * @param {Object} verificationData - Email verification data
   */
  async sendEmailVerification(verificationData) {
    if (!this.provider || !this.config) {
      throw new Error(
        "Email service not configured. Please configure provider first."
      );
    }

    if (this.provider === "sendgrid") {
      return await sendGridService.sendEmailVerification(verificationData);
    } else if (this.provider === "smtp") {
      return await genericSmtpService.sendEmailVerification(verificationData);
    } else if (this.provider === "gmail") {
      return await gmailSmtpService.sendEmailVerification(verificationData);
    } else {
      throw new Error("Unsupported email provider");
    }
  }

  /**
   * Get current provider configuration
   */
  getConfig() {
    return {
      provider: this.provider,
      config: this.config ? { ...this.config } : null,
    };
  }

  /**
   * Check if service is configured
   */
  isConfigured() {
    return this.provider !== null && this.config !== null;
  }

  /**
   * Get available providers
   */
  getAvailableProviders() {
    return [
      {
        id: "smtp",
        name: "Generic SMTP",
        description: "Any SMTP provider (Gmail, Outlook, Hostinger, etc.)",
        features: [
          "Any SMTP provider",
          "Custom domain",
          "No API limits",
          "Flexible configuration",
        ],
      },
      {
        id: "gmail",
        name: "Gmail SMTP",
        description: "Simple Gmail SMTP for basic email sending",
        features: ["Free", "Simple setup", "Gmail address", "Basic sending"],
      },
      {
        id: "sendgrid",
        name: "SendGrid",
        description: "Professional email service with custom domain support",
        features: [
          "Custom domain",
          "High deliverability",
          "Analytics",
          "Templates",
        ],
      },
    ];
  }

  /**
   * Static factory method to create EmailService with config
   * @param {Object} config - Email configuration
   * @returns {EmailService} EmailService instance
   */
  static withConfig(config) {
    return new EmailService(config);
  }

  /**
   * Get provider requirements
   * @param {string} provider - Email provider
   */
  getProviderRequirements(provider) {
    const requirements = {
      smtp: {
        host: {
          type: "string",
          required: true,
          description:
            "SMTP server hostname (e.g., smtp.gmail.com, smtp.hostinger.com)",
        },
        port: {
          type: "number",
          required: false,
          description: "SMTP port (587 for TLS, 465 for SSL, 25 for plain)",
        },
        email: {
          type: "string",
          required: true,
          description: "Your email address",
        },
        password: {
          type: "string",
          required: true,
          description: "Your email password or app password",
        },
        secure: {
          type: "boolean",
          required: false,
          description: "Use SSL/TLS (true for 465, false for others)",
        },
        rejectUnauthorized: {
          type: "boolean",
          required: false,
          description: "Reject unauthorized certificates (default: true)",
        },
      },
      sendgrid: {
        apiKey: {
          type: "string",
          required: true,
          description: "SendGrid API key from your SendGrid account",
        },
        sendingDomain: {
          type: "string",
          required: false,
          description: "Custom domain for sending emails (optional)",
        },
        senderEmail: {
          type: "string",
          required: false,
          description: "Sender email address (optional if domain is set)",
        },
        senderName: {
          type: "string",
          required: false,
          description: "Sender display name (optional)",
        },
      },
      gmail: {
        email: {
          type: "string",
          required: true,
          description: "Gmail address",
        },
        appPassword: {
          type: "string",
          required: true,
          description: "Gmail App Password (not regular password)",
        },
      },
    };

    return requirements[provider] || null;
  }
}

module.exports = EmailService;
