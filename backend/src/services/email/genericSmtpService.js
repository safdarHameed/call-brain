const nodemailer = require("nodemailer");
const templateLoader = require("../../utils/templateLoader");

class GenericSmtpService {
  constructor() {
    this.transporter = null;
    this.isConfigured = false;
  }

  /**
   * Configure any SMTP provider
   * @param {Object} config - SMTP configuration
   */
  configure(config) {
    try {
      // Validate required fields
      if (!config.host || !config.email || !config.password) {
        throw new Error("Host, email, and password are required");
      }

      const smtpConfig = {
        host: config.host,
        port: config.port || 587,
        secure: config.secure || false, // true for 465, false for other ports
        auth: {
          user: config.email,
          pass: config.password,
        },
        // Optional TLS settings
        tls: {
          rejectUnauthorized: config.rejectUnauthorized !== false, // Default true
          ciphers: config.ciphers || "SSLv3",
        },
        // Optional debug mode
        debug: config.debug || false,
        logger: config.logger || false,
      };

      this.transporter = nodemailer.createTransport(smtpConfig);
      this.isConfigured = true;

      return {
        success: true,
        message: `SMTP configured successfully for ${config.host}`,
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Validate SMTP configuration
   * @param {Object} config - SMTP configuration
   */
  async validateConfig(config) {
    try {
      const testTransporter = nodemailer.createTransport({
        host: config.host,
        port: config.port || 587,
        secure: config.secure || false,
        auth: {
          user: config.email,
          pass: config.password,
        },
        tls: {
          rejectUnauthorized: config.rejectUnauthorized !== false,
        },
      });

      // Test the connection
      await testTransporter.verify();

      return {
        success: true,
        message: "SMTP configuration is valid",
        data: {
          host: config.host,
          email: config.email,
          port: config.port || 587,
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Send email using configured SMTP
   * @param {Object} emailData - Email data
   */
  async sendEmail(emailData) {
    if (!this.isConfigured) {
      throw new Error("SMTP not configured. Please configure first.");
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
        message: "Email sent successfully",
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
      provider: "SMTP",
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
      subject: "Test Email - SMTP Configuration",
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
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
          <title>You're Invited!</title>
      </head>
      <body>
          <h2>You're invited to join ${invitationData.agencyName}</h2>
          <p>Hi ${invitationData.toName || "there"},</p>
          <p>You've been invited to join ${
            invitationData.agencyName
          } on CallBrain.</p>
          <p>Click the link below to accept the invitation:</p>
          <p><a href="${
            invitationData.invitationLink
          }" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Accept Invitation</a></p>
          <p>This invitation will expire in 7 days.</p>
          <hr>
          <p><small>CallBrain</small></p>
      </body>
      </html>
    `;

    const textContent = `
      You're invited to join ${invitationData.agencyName}
      
      Hi ${invitationData.toName || "there"},
      
      You've been invited to join ${
        invitationData.agencyName
      } on CallBrain.
      
      Click the link below to accept the invitation:
      
      ${invitationData.invitationLink}
      
      This invitation will expire in 7 days.
      
      ---
      CallBrain
    `;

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

module.exports = new GenericSmtpService();
