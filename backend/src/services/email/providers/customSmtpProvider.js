/**
 * Custom SMTP Email Provider
 * Implementation for sending emails via any SMTP server
 */

const nodemailer = require("nodemailer");

class CustomSmtpProvider {
  /**
   * @param {Object} smtpConfig - SMTP configuration
   * @param {string} smtpConfig.host - SMTP server hostname
   * @param {number} smtpConfig.port - SMTP server port
   * @param {boolean} smtpConfig.secure - Use TLS/SSL (true for port 465, false for 587)
   * @param {string} smtpConfig.username - SMTP username/email
   * @param {string} smtpConfig.password - SMTP password
   * @param {Object} senderConfig - Sender configuration
   * @param {string} senderConfig.fromEmail - From email address
   * @param {string} senderConfig.fromName - From name
   * @param {string} [senderConfig.replyTo] - Reply-to email
   */
  constructor(smtpConfig, senderConfig) {
    this.host = smtpConfig.host;
    this.port = smtpConfig.port;
    this.secure = smtpConfig.secure;
    this.username = smtpConfig.username;
    this.password = smtpConfig.password;
    this.fromEmail = senderConfig.fromEmail || smtpConfig.username;
    this.fromName = senderConfig.fromName;
    this.replyTo = senderConfig.replyTo;

    // Create nodemailer transporter
    this.transporter = nodemailer.createTransport({
      host: this.host,
      port: this.port,
      secure: this.secure, // true for 465, false for other ports
      auth: {
        user: this.username,
        pass: this.password,
      },
      tls: {
        // Do not fail on invalid certs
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
        `[Custom SMTP] Email sent to ${to}, messageId: ${info.messageId}`
      );

      return {
        success: true,
        provider: "custom-smtp",
        messageId: info.messageId,
        response: info.response,
      };
    } catch (error) {
      console.error("[Custom SMTP] Send error:", error.message);

      let errorMessage = error.message || "Failed to send email";

      // Provide helpful error messages
      if (error.code === "EAUTH") {
        errorMessage =
          "Authentication failed. Please check your SMTP username and password.";
      } else if (error.code === "ECONNECTION" || error.code === "ETIMEDOUT") {
        errorMessage = `Connection failed. Please check your SMTP host (${this.host}) and port (${this.port}).`;
      } else if (error.code === "EENVELOPE") {
        errorMessage = "Invalid email address.";
      }

      throw new Error(`Custom SMTP: ${errorMessage}`);
    }
  }

  /**
   * Verify SMTP credentials by attempting to connect
   * @returns {Promise<Object>} Verification result
   */
  async verify() {
    try {
      // Verify transporter connection
      await this.transporter.verify();

      return {
        success: true,
        provider: "custom-smtp",
        host: this.host,
        port: this.port,
        message: "SMTP credentials verified successfully",
      };
    } catch (error) {
      console.error("[Custom SMTP] Verification error:", error.message);

      let errorMessage = error.message || "Verification failed";

      if (error.code === "EAUTH") {
        errorMessage =
          "Invalid username or password. Please check your SMTP credentials.";
      } else if (error.code === "ECONNECTION" || error.code === "ETIMEDOUT") {
        errorMessage = `Connection failed. Please check your SMTP host (${this.host}) and port (${this.port}).`;
      } else if (error.code === "ECERT") {
        errorMessage =
          "SSL/TLS certificate error. Please check your secure setting.";
      }

      return {
        success: false,
        provider: "custom-smtp",
        error: errorMessage,
      };
    }
  }
}

module.exports = CustomSmtpProvider;
