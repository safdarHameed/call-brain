/**
 * Email Provider Service
 * Abstract service for sending emails through different providers
 */

const SendGridProvider = require("./providers/sendgridProvider");
const MailgunProvider = require("./providers/mailgunProvider");
const GoogleSmtpProvider = require("./providers/googleSmtpProvider");
const CustomSmtpProvider = require("./providers/customSmtpProvider");
const User = require("../../models/user");

/**
 * Get email provider instance for an agency
 * @param {string} agencyId - Agency user ID
 * @returns {Promise<Object>} Email provider instance
 */
async function getEmailProvider(agencyId) {
  // Fetch agency with email settings (including apiKey, gmailAppPassword, and smtp password)
  const agency = await User.findById(agencyId).select(
    "+agencySettings.emailSettings.apiKey +agencySettings.emailSettings.gmailAppPassword +agencySettings.emailSettings.smtp.password"
  );

  if (!agency || agency.role !== "agency") {
    throw new Error("Agency not found");
  }

  const emailSettings = agency.agencySettings?.emailSettings;

  if (!emailSettings?.isConfigured || !emailSettings?.provider) {
    return null; // Not configured, will use default system email
  }

  const {
    provider,
    apiKey,
    mailgunDomain,
    gmailEmail,
    gmailAppPassword,
    smtp,
    fromEmail,
    fromName,
    replyTo,
  } = emailSettings;

  const senderConfig = {
    fromEmail: fromEmail || agency.email,
    fromName:
      fromName ||
      agency.agencySettings?.branding?.companyName ||
      "CallBrain",
    replyTo: replyTo || fromEmail || agency.email,
  };

  switch (provider) {
    case "sendgrid":
      if (!apiKey) {
        throw new Error("SendGrid API key not configured");
      }
      return new SendGridProvider(apiKey, senderConfig);
    case "mailgun":
      if (!apiKey) {
        throw new Error("Mailgun API key not configured");
      }
      if (!mailgunDomain) {
        throw new Error("Mailgun domain not configured");
      }
      return new MailgunProvider(apiKey, mailgunDomain, senderConfig);
    case "gmail":
      if (!gmailEmail || !gmailAppPassword) {
        throw new Error("Gmail email and App Password not configured");
      }
      return new GoogleSmtpProvider(gmailEmail, gmailAppPassword, senderConfig);
    case "smtp":
      if (!smtp?.host || !smtp?.port || !smtp?.username || !smtp?.password) {
        throw new Error(
          "SMTP configuration incomplete. Please provide host, port, username, and password."
        );
      }
      return new CustomSmtpProvider(smtp, senderConfig);
    default:
      throw new Error(`Unknown email provider: ${provider}`);
  }
}

/**
 * Send email using agency's configured provider or fallback to system default
 * @param {Object} options
 * @param {string} options.agencyId - Agency user ID
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.html - HTML content
 * @param {string} [options.text] - Plain text content
 * @returns {Promise<Object>} Send result
 */
async function sendEmail({ agencyId, to, subject, html, text }) {
  try {
    const provider = await getEmailProvider(agencyId);

    if (provider) {
      return await provider.send({ to, subject, html, text });
    }

    // Fallback to system default email (use existing email service)
    const { sendEmail: sendSystemEmail } = require("../../config/emailConfig");
    await sendSystemEmail({
      to,
      subject,
      html,
      text,
    });

    return { success: true, provider: "system" };
  } catch (error) {
    console.error("[EmailProviderService] Send failed:", error);
    throw error;
  }
}

/**
 * Verify email provider credentials
 * @param {string} provider - Provider name (sendgrid, mailgun)
 * @param {string} apiKey - API key
 * @param {string} [mailgunDomain] - Mailgun domain (required for mailgun)
 * @returns {Promise<Object>} Verification result
 */
async function verifyCredentials(
  provider,
  apiKey,
  mailgunDomain,
  gmailEmail,
  gmailAppPassword,
  smtpConfig
) {
  try {
    let providerInstance;

    switch (provider) {
      case "sendgrid":
        providerInstance = new SendGridProvider(apiKey, {});
        break;
      case "mailgun":
        if (!mailgunDomain) {
          throw new Error("Mailgun domain is required");
        }
        providerInstance = new MailgunProvider(apiKey, mailgunDomain, {});
        break;
      case "gmail":
        if (!gmailEmail || !gmailAppPassword) {
          throw new Error("Gmail email and App Password are required");
        }
        providerInstance = new GoogleSmtpProvider(
          gmailEmail,
          gmailAppPassword,
          {}
        );
        break;
      case "smtp":
        if (
          !smtpConfig?.host ||
          !smtpConfig?.port ||
          !smtpConfig?.username ||
          !smtpConfig?.password
        ) {
          throw new Error(
            "SMTP host, port, username, and password are required"
          );
        }
        providerInstance = new CustomSmtpProvider(smtpConfig, {});
        break;
      default:
        throw new Error(`Unknown provider: ${provider}`);
    }

    const result = await providerInstance.verify();
    return result;
  } catch (error) {
    console.error("[EmailProviderService] Verification failed:", error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Send test email
 * @param {Object} options
 * @param {string} options.provider - Provider name
 * @param {string} options.apiKey - API key
 * @param {string} [options.mailgunDomain] - Mailgun domain
 * @param {string} options.to - Recipient email
 * @param {string} options.fromEmail - Sender email
 * @param {string} options.fromName - Sender name
 * @returns {Promise<Object>} Test result
 */
async function sendTestEmail({
  provider,
  apiKey,
  mailgunDomain,
  gmailEmail,
  gmailAppPassword,
  smtpConfig,
  to,
  fromEmail,
  fromName,
}) {
  try {
    let providerInstance;
    const senderConfig = { fromEmail, fromName, replyTo: fromEmail };

    switch (provider) {
      case "sendgrid":
        providerInstance = new SendGridProvider(apiKey, senderConfig);
        break;
      case "mailgun":
        if (!mailgunDomain) {
          throw new Error("Mailgun domain is required");
        }
        providerInstance = new MailgunProvider(
          apiKey,
          mailgunDomain,
          senderConfig
        );
        break;
      case "gmail":
        if (!gmailEmail || !gmailAppPassword) {
          throw new Error("Gmail email and App Password are required");
        }
        providerInstance = new GoogleSmtpProvider(
          gmailEmail,
          gmailAppPassword,
          senderConfig
        );
        break;
      case "smtp":
        if (
          !smtpConfig?.host ||
          !smtpConfig?.port ||
          !smtpConfig?.username ||
          !smtpConfig?.password
        ) {
          throw new Error(
            "SMTP host, port, username, and password are required"
          );
        }
        providerInstance = new CustomSmtpProvider(smtpConfig, senderConfig);
        break;
      default:
        throw new Error(`Unknown provider: ${provider}`);
    }

    const result = await providerInstance.send({
      to,
      subject: "Test Email - Email Configuration Verified",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #4F46E5;">✅ Email Configuration Successful!</h2>
          <p>This is a test email to verify your email provider configuration.</p>
          <p><strong>Provider:</strong> ${provider}</p>
          <p><strong>From:</strong> ${fromName} &lt;${fromEmail}&gt;</p>
          <p><strong>Sent at:</strong> ${new Date().toISOString()}</p>
          <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 20px 0;">
          <p style="color: #6B7280; font-size: 12px;">
            This email was sent from your Voice Agent Platform.
          </p>
        </div>
      `,
      text: `Email Configuration Successful!\n\nProvider: ${provider}\nFrom: ${fromName} <${fromEmail}>\nSent at: ${new Date().toISOString()}`,
    });

    return { success: true, ...result };
  } catch (error) {
    console.error("[EmailProviderService] Test email failed:", error);
    return {
      success: false,
      error: error.message,
    };
  }
}

module.exports = {
  getEmailProvider,
  sendEmail,
  verifyCredentials,
  sendTestEmail,
};
