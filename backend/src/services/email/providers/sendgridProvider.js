/**
 * SendGrid Email Provider
 * Implementation for sending emails via SendGrid API
 */

const sgMail = require("@sendgrid/mail");

class SendGridProvider {
  /**
   * @param {string} apiKey - SendGrid API key
   * @param {Object} senderConfig - Sender configuration
   * @param {string} senderConfig.fromEmail - From email address
   * @param {string} senderConfig.fromName - From name
   * @param {string} [senderConfig.replyTo] - Reply-to email
   */
  constructor(apiKey, senderConfig) {
    this.apiKey = apiKey;
    this.fromEmail = senderConfig.fromEmail;
    this.fromName = senderConfig.fromName;
    this.replyTo = senderConfig.replyTo;

    // Initialize SendGrid with API key
    sgMail.setApiKey(apiKey);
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
      const msg = {
        to,
        from: {
          email: this.fromEmail,
          name: this.fromName,
        },
        subject,
        html,
        ...(text && { text }),
        ...(this.replyTo && { replyTo: this.replyTo }),
      };

      const [response] = await sgMail.send(msg);

      console.log(
        `[SendGrid] Email sent to ${to}, status: ${response.statusCode}`
      );

      return {
        success: true,
        provider: "sendgrid",
        messageId: response.headers["x-message-id"],
        statusCode: response.statusCode,
      };
    } catch (error) {
      console.error(
        "[SendGrid] Send error:",
        error.response?.body || error.message
      );

      const errorMessage =
        error.response?.body?.errors?.[0]?.message ||
        error.message ||
        "Failed to send email";

      throw new Error(`SendGrid: ${errorMessage}`);
    }
  }

  /**
   * Verify API key is valid
   * @returns {Promise<Object>} Verification result
   */
  async verify() {
    try {
      // SendGrid doesn't have a direct API key verification endpoint
      // We can check by making a request to get API keys (which requires valid auth)
      // Or we attempt a simple operation

      const client = require("@sendgrid/client");
      client.setApiKey(this.apiKey);

      const request = {
        method: "GET",
        url: "/v3/scopes",
      };

      const [response] = await client.request(request);

      return {
        success: true,
        provider: "sendgrid",
        scopes: response.body?.scopes || [],
      };
    } catch (error) {
      console.error(
        "[SendGrid] Verification error:",
        error.response?.body || error.message
      );

      const errorMessage =
        error.response?.body?.errors?.[0]?.message ||
        error.message ||
        "Invalid API key";

      return {
        success: false,
        provider: "sendgrid",
        error: errorMessage,
      };
    }
  }
}

module.exports = SendGridProvider;
