const nodemailer = require("nodemailer");
const templateLoader = require("../../utils/templateLoader");

class GmailSmtpService {
  constructor() {
    this.transporter = null;
    this.isConfigured = false;
  }

  /**
   * Configure Gmail SMTP
   * @param {Object} config - Gmail configuration
   */
  configure(config) {
    try {
      // Validate required fields
      if (!config.email || !config.appPassword) {
        throw new Error("Gmail email and app password are required");
      }

      const smtpConfig = {
        service: "gmail",
        auth: {
          user: config.email,
          pass: config.appPassword, // Gmail App Password (not regular password)
        },
        // Gmail specific settings
        secure: true,
        tls: {
          rejectUnauthorized: false,
        },
      };

      this.transporter = nodemailer.createTransport(smtpConfig);
      this.isConfigured = true;

      return {
        success: true,
        message: `Gmail SMTP configured successfully for ${config.email}`,
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Validate Gmail configuration
   * @param {Object} config - Gmail configuration
   */
  async validateConfig(config) {
    try {
      const testTransporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: config.email,
          pass: config.appPassword,
        },
        secure: true,
        tls: {
          rejectUnauthorized: false,
        },
      });

      // Test the connection
      await testTransporter.verify();

      return {
        success: true,
        message: "Gmail configuration is valid",
        data: {
          email: config.email,
          service: "gmail",
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Send email using Gmail SMTP
   * @param {Object} emailData - Email data
   */
  async sendEmail(emailData) {
    if (!this.isConfigured) {
      throw new Error("Gmail SMTP not configured. Please configure first.");
    }

    try {
      const mailOptions = {
        from: {
          name: emailData.fromName || "CallBrain",
          address: emailData.from,
        },
        to: emailData.to,
        subject: emailData.subject,
        html: emailData.html,
        text: emailData.text || null,
        // Optional attachments
        attachments: emailData.attachments || [],
        // Optional reply-to
        replyTo: emailData.replyTo || null,
      };

      const result = await this.transporter.sendMail(mailOptions);

      return {
        success: true,
        messageId: result.messageId,
        message: "Email sent successfully via Gmail",
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        details: error.response || null,
      };
    }
  }

  /**
   * Send test email
   * @param {Object} testData - Test email data
   */
  async sendTestEmail(testData) {
    const variables = {
      fromEmail: testData.fromEmail,
      toEmail: testData.toEmail,
      provider: "Gmail",
      sentAt: new Date().toLocaleString(),
    };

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
      subject: "Test Email - Gmail SMTP Configuration",
      html: htmlContent,
      text: textContent,
    });
  }

  /**
   * Send password reset email
   * @param {Object} resetData - Password reset data
   */
  async sendPasswordReset(resetData) {
    const variables = {
      toName: resetData.toName || "there",
      resetLink: resetData.resetLink,
      toEmail: resetData.toEmail,
    };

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
   * Send email verification
   * @param {Object} verificationData - Email verification data
   */
  async sendEmailVerification(verificationData) {
    const variables = {
      toName: verificationData.toName || "there",
      verificationLink: verificationData.verificationLink,
      toEmail: verificationData.toEmail,
    };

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
   * Send invitation email
   * @param {Object} invitationData - Invitation data
   */
  async sendInvitation(invitationData) {
    const variables = {
      toName: invitationData.toName || "there",
      agencyName: invitationData.agencyName,
      invitationLink: invitationData.invitationLink,
      toEmail: invitationData.toEmail,
    };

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
}

module.exports = new GmailSmtpService();
