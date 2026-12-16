/**
 * Branded Email Service
 * Service for sending branded emails using agency's email settings
 */

const fs = require("fs");
const path = require("path");
const Handlebars = require("handlebars");
const User = require("../../models/user");
const { sendEmail } = require("./emailProviderService");

// Register Handlebars helpers
Handlebars.registerHelper("if", function (conditional, options) {
  if (conditional) {
    return options.fn(this);
  }
  return options.inverse(this);
});

Handlebars.registerHelper("unless", function (conditional, options) {
  if (!conditional) {
    return options.fn(this);
  }
  return options.inverse(this);
});

/**
 * Load and compile email template
 * @param {string} templateName - Template file name (without extension)
 * @returns {Object} Compiled templates { html, text }
 */
function loadTemplate(templateName) {
  const templatesDir = path.join(__dirname, "../../templates");

  const htmlPath = path.join(templatesDir, `${templateName}.html`);
  const textPath = path.join(templatesDir, `${templateName}.txt`);

  let htmlTemplate = null;
  let textTemplate = null;

  if (fs.existsSync(htmlPath)) {
    const htmlContent = fs.readFileSync(htmlPath, "utf-8");
    htmlTemplate = Handlebars.compile(htmlContent);
  }

  if (fs.existsSync(textPath)) {
    const textContent = fs.readFileSync(textPath, "utf-8");
    textTemplate = Handlebars.compile(textContent);
  }

  return { htmlTemplate, textTemplate };
}

/**
 * Get email branding data for an agency or admin
 * @param {string} userId - User ID (agency or admin)
 * @returns {Promise<Object>} Branding data
 */
async function getAgencyBranding(userId) {
  const user = await User.findById(userId);

  if (!user) {
    throw new Error("User not found");
  }

  // Handle admin users
  if (user.role === "admin") {
    const emailBranding = user.adminSettings?.emailSettings?.branding || {};

    return {
      logoUrl: emailBranding.logoUrl || null,
      primaryColor: emailBranding.primaryColor || "#4F46E5",
      secondaryColor: emailBranding.secondaryColor || "#10B981",
      companyName: emailBranding.companyName || "CallBrain",
      website: emailBranding.website || null,
      supportEmail: emailBranding.supportEmail || user.email,
      footerText: emailBranding.footerText || null,
      year: new Date().getFullYear(),
    };
  }

  // Handle agency users
  if (user.role !== "agency") {
    throw new Error("User must be an agency or admin");
  }

  const emailBranding = user.agencySettings?.emailSettings?.branding || {};
  const generalBranding = user.agencySettings?.branding || {};

  // Merge email branding with general branding (email branding takes priority)
  return {
    logoUrl: emailBranding.logoUrl || generalBranding.logo || null,
    primaryColor:
      emailBranding.primaryColor || generalBranding.primaryColor || "#4F46E5",
    secondaryColor:
      emailBranding.secondaryColor ||
      generalBranding.secondaryColor ||
      "#10B981",
    companyName:
      emailBranding.companyName ||
      generalBranding.companyName ||
      "CallBrain",
    website: emailBranding.website || null,
    supportEmail: emailBranding.supportEmail || user.email,
    footerText: emailBranding.footerText || null,
    year: new Date().getFullYear(),
  };
}

/**
 * Send branded client invitation email
 * @param {Object} options
 * @param {string} options.agencyId - Agency user ID
 * @param {string} options.clientEmail - Client's email address
 * @param {string} options.clientName - Client's name
 * @param {string} options.inviteLink - Invitation/registration link
 * @param {string} [options.temporaryPassword] - Temporary password (if applicable)
 * @returns {Promise<Object>} Send result
 */
async function sendClientInvitation({
  agencyId,
  clientEmail,
  clientName,
  inviteLink,
  temporaryPassword,
}) {
  try {
    // Get agency branding
    const branding = await getAgencyBranding(agencyId);

    // Load template
    const { htmlTemplate, textTemplate } = loadTemplate(
      "client-invitation-branded"
    );

    if (!htmlTemplate) {
      throw new Error("Email template not found");
    }

    // Prepare template data
    const templateData = {
      ...branding,
      clientEmail,
      clientName: clientName || "there",
      inviteLink,
      temporaryPassword,
    };

    // Render templates
    const html = htmlTemplate(templateData);
    const text = textTemplate ? textTemplate(templateData) : null;

    // Send email
    const result = await sendEmail({
      agencyId,
      to: clientEmail,
      subject: `You're invited to join ${branding.companyName}!`,
      html,
      text,
    });

    console.log(
      `[BrandedEmail] Invitation sent to ${clientEmail} for agency ${agencyId}`
    );

    return {
      success: true,
      ...result,
    };
  } catch (error) {
    console.error("[BrandedEmail] Failed to send invitation:", error);
    throw error;
  }
}

/**
 * Send branded client password reset email
 * @param {Object} options
 * @param {string} options.agencyId - Agency user ID
 * @param {string} options.clientEmail - Client's email address
 * @param {string} options.clientName - Client's name
 * @param {string} options.resetLink - Password reset link
 * @returns {Promise<Object>} Send result
 */
async function sendClientPasswordReset({
  agencyId,
  clientEmail,
  clientName,
  resetLink,
}) {
  try {
    // Get agency branding
    const branding = await getAgencyBranding(agencyId);

    // Load template
    const { htmlTemplate, textTemplate } = loadTemplate(
      "client-password-reset-branded"
    );

    if (!htmlTemplate) {
      throw new Error("Email template not found");
    }

    // Prepare template data
    const templateData = {
      ...branding,
      clientEmail,
      clientName: clientName || "there",
      resetLink,
    };

    // Render templates
    const html = htmlTemplate(templateData);
    const text = textTemplate ? textTemplate(templateData) : null;

    // Send email
    const result = await sendEmail({
      agencyId,
      to: clientEmail,
      subject: `Reset Your Password - ${branding.companyName}`,
      html,
      text,
    });

    console.log(
      `[BrandedEmail] Password reset email sent to ${clientEmail} for agency ${agencyId}`
    );

    return {
      success: true,
      ...result,
    };
  } catch (error) {
    console.error("[BrandedEmail] Failed to send password reset:", error);
    throw error;
  }
}

/**
 * Preview email template with branding
 * @param {Object} options
 * @param {string} options.agencyId - Agency user ID
 * @param {string} options.templateName - Template name
 * @param {Object} [options.sampleData] - Sample data for preview
 * @returns {Promise<Object>} Preview HTML and text
 */
async function previewTemplate({ agencyId, templateName, sampleData = {} }) {
  try {
    // Get agency branding
    const branding = await getAgencyBranding(agencyId);

    // Load template
    const { htmlTemplate, textTemplate } = loadTemplate(templateName);

    if (!htmlTemplate) {
      throw new Error("Email template not found");
    }

    // Default sample data for client invitation
    const defaultSampleData = {
      clientEmail: "client@example.com",
      clientName: "John Doe",
      inviteLink: "https://example.com/register?token=sample",
    };

    // Merge branding with sample data
    const templateData = {
      ...branding,
      ...defaultSampleData,
      ...sampleData,
    };

    // Render templates
    const html = htmlTemplate(templateData);
    const text = textTemplate ? textTemplate(templateData) : null;

    return {
      html,
      text,
      branding,
    };
  } catch (error) {
    console.error("[BrandedEmail] Failed to preview template:", error);
    throw error;
  }
}

module.exports = {
  sendClientInvitation,
  sendClientPasswordReset,
  previewTemplate,
  getAgencyBranding,
};
