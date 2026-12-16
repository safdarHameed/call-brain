const sgMail = require("@sendgrid/mail");
const templateLoader = require("../../utils/templateLoader");

class SendGridService {
  constructor() {
    this.isConfigured = false;
  }

  /**
   * Configure SendGrid with API key
   * @param {string} apiKey - SendGrid API key
   */
  configure(apiKey) {
    try {
      sgMail.setApiKey(apiKey);
      this.isConfigured = true;
      return { success: true, message: "SendGrid configured successfully" };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Validate SendGrid API key
   * @param {string} apiKey - SendGrid API key to validate
   */
  async validateApiKey(apiKey) {
    try {
      // Temporarily set the API key
      sgMail.setApiKey(apiKey);

      // Test the API key by making a simple request
      const response = await fetch("https://api.sendgrid.com/v3/user/profile", {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        const profile = await response.json();
        return {
          success: true,
          message: "API key is valid",
          data: {
            email: profile.email,
            firstName: profile.first_name,
            lastName: profile.last_name,
          },
        };
      } else {
        return { success: false, error: "Invalid API key" };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Send email using SendGrid
   * @param {Object} emailData - Email data
   * @param {string} emailData.to - Recipient email
   * @param {string} emailData.from - Sender email
   * @param {string} emailData.subject - Email subject
   * @param {string} emailData.html - HTML content
   * @param {string} emailData.text - Text content (optional)
   * @param {string} emailData.fromName - Sender name (optional)
   */
  async sendEmail(emailData) {
    if (!this.isConfigured) {
      throw new Error("SendGrid not configured. Please set API key first.");
    }

    try {
      const msg = {
        to: emailData.to,
        from: {
          email: emailData.from,
          name: emailData.fromName || null,
        },
        subject: emailData.subject,
        html: emailData.html,
        text: emailData.text || null,
      };

      const response = await sgMail.send(msg);

      return {
        success: true,
        messageId: response[0].headers["x-message-id"],
        message: "Email sent successfully",
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        details: error.response?.body || null,
      };
    }
  }

  /**
   * Send invitation email
   * @param {Object} invitationData - Invitation data
   * @param {string} invitationData.toEmail - Recipient email
   * @param {string} invitationData.toName - Recipient name
   * @param {string} invitationData.fromEmail - Sender email
   * @param {string} invitationData.fromName - Sender name
   * @param {string} invitationData.agencyName - Agency name
   * @param {string} invitationData.invitationLink - Invitation link
   */
  async sendInvitation(invitationData) {
    // Prepare template variables
    const variables = {
      toName: invitationData.toName || "there",
      agencyName: invitationData.agencyName,
      invitationLink: invitationData.invitationLink,
    };

    // Load and process templates
    const htmlContent = await templateLoader.loadAndProcessTemplate(
      "invitation",
      variables,
      "html"
    );
    const textContent = await templateLoader.loadAndProcessTemplate(
      "invitation",
      variables,
      "txt"
    );

    return await this.sendEmail({
      to: invitationData.toEmail,
      from: invitationData.fromEmail,
      fromName: invitationData.fromName,
      subject: `You're invited to join ${invitationData.agencyName}`,
      html: htmlContent,
      text: textContent,
    });
  }

  /**
   * Send email verification
   * @param {Object} verificationData - Email verification data
   * @param {string} verificationData.toEmail - Recipient email
   * @param {string} verificationData.toName - Recipient name
   * @param {string} verificationData.fromEmail - Sender email
   * @param {string} verificationData.fromName - Sender name
   * @param {string} verificationData.verificationLink - Verification link
   */
  async sendEmailVerification(verificationData) {
    // Prepare template variables
    const variables = {
      toName: verificationData.toName || "there",
      verificationLink: verificationData.verificationLink,
      toEmail: verificationData.toEmail,
    };

    // Load and process templates
    const htmlContent = await templateLoader.loadAndProcessTemplate(
      "email-verification",
      variables,
      "html"
    );
    const textContent = await templateLoader.loadAndProcessTemplate(
      "email-verification",
      variables,
      "txt"
    );

    return await this.sendEmail({
      to: verificationData.toEmail,
      from: verificationData.fromEmail,
      fromName: verificationData.fromName,
      subject: "Verify Your Email Address",
      html: htmlContent,
      text: textContent,
    });
  }

  /**
   * Send password reset email
   * @param {Object} resetData - Password reset data
   * @param {string} resetData.toEmail - Recipient email
   * @param {string} resetData.toName - Recipient name
   * @param {string} resetData.fromEmail - Sender email
   * @param {string} resetData.fromName - Sender name
   * @param {string} resetData.resetLink - Password reset link
   */
  async sendPasswordReset(resetData) {
    // Prepare template variables
    const variables = {
      toName: resetData.toName || "there",
      resetLink: resetData.resetLink,
      fromName: resetData.fromName,
    };

    // Load and process templates
    const htmlContent = await templateLoader.loadAndProcessTemplate(
      "password-reset",
      variables,
      "html"
    );
    const textContent = await templateLoader.loadAndProcessTemplate(
      "password-reset",
      variables,
      "txt"
    );

    return await this.sendEmail({
      to: resetData.toEmail,
      from: resetData.fromEmail,
      fromName: resetData.fromName,
      subject: "Password Reset Request",
      html: htmlContent,
      text: textContent,
    });
  }

  /**
   * Send test email
   * @param {Object} testData - Test email data
   * @param {string} testData.toEmail - Recipient email
   * @param {string} testData.fromEmail - Sender email
   * @param {string} testData.fromName - Sender name
   */
  async sendTestEmail(testData) {
    // Prepare template variables
    const variables = {
      fromEmail: testData.fromEmail,
      toEmail: testData.toEmail,
      provider: "SendGrid",
      sentAt: new Date().toLocaleString(),
    };

    // Load and process templates
    const htmlContent = await templateLoader.loadAndProcessTemplate(
      "test-email",
      variables,
      "html"
    );
    const textContent = await templateLoader.loadAndProcessTemplate(
      "test-email",
      variables,
      "txt"
    );

    return await this.sendEmail({
      to: testData.toEmail,
      from: testData.fromEmail,
      fromName: testData.fromName,
      subject: "Test Email - SendGrid Configuration",
      html: htmlContent,
      text: textContent,
    });
  }
}

module.exports = new SendGridService();
