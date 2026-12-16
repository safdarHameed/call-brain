/**
 * Google SMTP Email Provider
 * Implementation for sending emails via Gmail/Google Workspace SMTP
 */

const nodemailer = require("nodemailer");

class GoogleSmtpProvider {
  /**
   * @param {string} email - Gmail/Google Workspace email address
   * @param {string} appPassword - Gmail App Password (not regular password)
   * @param {Object} senderConfig - Sender configuration
   * @param {string} senderConfig.fromEmail - From email address
   * @param {string} senderConfig.fromName - From name
   * @param {string} [senderConfig.replyTo] - Reply-to email
   */
  constructor(email, appPassword, senderConfig) {
    this.email = email;
    this.appPassword = appPassword;
    this.fromEmail = senderConfig.fromEmail || email;
    this.fromName = senderConfig.fromName;
    this.replyTo = senderConfig.replyTo;

    // Create nodemailer transporter
    this.transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: email,
        pass: appPassword, // Gmail App Password
      },
      secure: true,
      tls: {
        rejectUnauthorized: false,
      },
    });
  }

  /**
   * Send an email
   * @param {Object} options
   * @param {string} options.to - Recipient email
   * @param {string} options.subject - Email subject
   * @param {string} options.html - HTML content
   * @param {string} [options.text] - Plain text content
   * @returns {Promise<Object>} Send result
   */
  async send({ to, subject, html, text }) {
    try {
      const mailOptions = {
        from: this.fromName
          ? `${this.fromName} <${this.fromEmail}>`
          : this.fromEmail,
        to,
        subject,
        html,
        ...(text && { text }),
        ...(this.replyTo && { replyTo: this.replyTo }),
      };

      const info = await this.transporter.sendMail(mailOptions);

      console.log(
        `[Google SMTP] Email sent to ${to}, messageId: ${info.messageId}`
      );

      return {
        success: true,
        provider: "google-smtp",
        messageId: info.messageId,
        response: info.response,
      };
    } catch (error) {
      console.error("[Google SMTP] Send error:", error.message);

      let errorMessage = error.message || "Failed to send email";

      // Provide helpful error messages
      if (error.code === "EAUTH") {
        errorMessage =
          "Authentication failed. Please check your email and App Password.";
      } else if (error.code === "ECONNECTION") {
        errorMessage =
          "Connection failed. Please check your internet connection.";
      }

      throw new Error(`Google SMTP: ${errorMessage}`);
    }
  }

  /**
   * Verify credentials by attempting to connect
   * @returns {Promise<Object>} Verification result
   */
  async verify() {
    try {
      // Verify transporter connection
      await this.transporter.verify();

      return {
        success: true,
        provider: "google-smtp",
        email: this.email,
        message: "Gmail SMTP credentials verified successfully",
      };
    } catch (error) {
      console.error("[Google SMTP] Verification error:", error.message);

      let errorMessage = error.message || "Verification failed";

      if (error.code === "EAUTH") {
        errorMessage =
          "Invalid email or App Password. Please check your credentials.";
      } else if (error.code === "ECONNECTION") {
        errorMessage =
          "Connection failed. Please check your internet connection.";
      }

      return {
        success: false,
        provider: "google-smtp",
        error: errorMessage,
      };
    }
  }
}

module.exports = GoogleSmtpProvider;
