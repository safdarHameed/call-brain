/**
 * Mailgun Email Provider
 * Implementation for sending emails via Mailgun API
 */

const formData = require("form-data");
const Mailgun = require("mailgun.js");

class MailgunProvider {
  /**
   * @param {string} apiKey - Mailgun API key
   * @param {string} domain - Mailgun sending domain
   * @param {Object} senderConfig - Sender configuration
   * @param {string} senderConfig.fromEmail - From email address
   * @param {string} senderConfig.fromName - From name
   * @param {string} [senderConfig.replyTo] - Reply-to email
   */
  constructor(apiKey, domain, senderConfig) {
    this.apiKey = apiKey;
    this.domain = domain;
    this.fromEmail = senderConfig.fromEmail;
    this.fromName = senderConfig.fromName;
    this.replyTo = senderConfig.replyTo;

    // Initialize Mailgun client
    const mailgun = new Mailgun(formData);
    this.client = mailgun.client({
      username: "api",
      key: apiKey,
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
      const messageData = {
        from: `${this.fromName} <${this.fromEmail}>`,
        to: [to],
        subject,
        html,
        ...(text && { text }),
        ...(this.replyTo && { "h:Reply-To": this.replyTo }),
      };

      const result = await this.client.messages.create(
        this.domain,
        messageData
      );

      console.log(`[Mailgun] Email sent to ${to}, id: ${result.id}`);

      return {
        success: true,
        provider: "mailgun",
        messageId: result.id,
        message: result.message,
      };
    } catch (error) {
      console.error("[Mailgun] Send error:", error.message);

      const errorMessage =
        error.details || error.message || "Failed to send email";

      throw new Error(`Mailgun: ${errorMessage}`);
    }
  }

  /**
   * Verify API key and domain are valid
   * @returns {Promise<Object>} Verification result
   */
  async verify() {
    try {
      // Try to get domain info to verify credentials
      const domainInfo = await this.client.domains.get(this.domain);

      return {
        success: true,
        provider: "mailgun",
        domain: domainInfo.name,
        state: domainInfo.state,
        isVerified: domainInfo.state === "active",
      };
    } catch (error) {
      console.error("[Mailgun] Verification error:", error.message);

      // Try to determine if it's an API key issue or domain issue
      let errorMessage = error.message || "Verification failed";

      if (error.status === 401) {
        errorMessage = "Invalid API key";
      } else if (error.status === 404) {
        errorMessage = `Domain '${this.domain}' not found. Please check your Mailgun domain.`;
      }

      return {
        success: false,
        provider: "mailgun",
        error: errorMessage,
      };
    }
  }
}

module.exports = MailgunProvider;
