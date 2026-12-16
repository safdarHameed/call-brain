/**
 * Email Settings Controller
 * Handles email provider configuration and branding for agencies
 */

const User = require("../models/user");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");
const {
  verifyCredentials,
  sendTestEmail,
} = require("../services/email/emailProviderService");
const { previewTemplate } = require("../services/email/brandedEmailService");

/**
 * Get email settings for agency
 * GET /api/v1/agency/email-settings
 */
exports.getEmailSettings = catchAsync(async (req, res, next) => {
  const agencyId = req.user?.id;

  if (!agencyId) {
    return next(new AppError("Authentication required", 401));
  }

  const agency = await User.findById(agencyId);

  if (!agency || agency.role !== "agency") {
    return next(new AppError("Agency not found", 404));
  }

  const emailSettings = agency.agencySettings?.emailSettings || {};

  // Return settings without sensitive data (security)
  const safeSettings = {
    provider: emailSettings.provider || null,
    hasApiKey: !!emailSettings.apiKey,
    mailgunDomain: emailSettings.mailgunDomain || null,
    gmailEmail: emailSettings.gmailEmail || null,
    hasGmailAppPassword: !!emailSettings.gmailAppPassword,
    smtp: emailSettings.smtp
      ? {
          host: emailSettings.smtp.host || null,
          port: emailSettings.smtp.port || null,
          secure:
            emailSettings.smtp.secure !== undefined
              ? emailSettings.smtp.secure
              : true,
          username: emailSettings.smtp.username || null,
          hasPassword: !!emailSettings.smtp.password,
        }
      : null,
    fromEmail: emailSettings.fromEmail || null,
    fromName: emailSettings.fromName || null,
    replyTo: emailSettings.replyTo || null,
    branding: emailSettings.branding || {
      logoUrl: null,
      primaryColor: "#4F46E5",
      secondaryColor: "#10B981",
      footerText: null,
      companyName: null,
      website: null,
      supportEmail: null,
    },
    isConfigured: emailSettings.isConfigured || false,
    lastTestedAt: emailSettings.lastTestedAt || null,
    testStatus: emailSettings.testStatus || null,
  };

  return successResponse(
    res,
    safeSettings,
    "Email settings retrieved successfully"
  );
});

/**
 * Update email settings for agency
 * PUT /api/v1/agency/email-settings
 */
exports.updateEmailSettings = catchAsync(async (req, res, next) => {
  const agencyId = req.user?.id;

  if (!agencyId) {
    return next(new AppError("Authentication required", 401));
  }

  const agency = await User.findById(agencyId).select(
    "+agencySettings.emailSettings.apiKey +agencySettings.emailSettings.gmailAppPassword +agencySettings.emailSettings.smtp.password"
  );

  if (!agency || agency.role !== "agency") {
    return next(new AppError("Agency not found", 404));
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
    branding,
  } = req.body;

  // Validate provider
  if (
    provider &&
    !["sendgrid", "mailgun", "gmail", "smtp"].includes(provider)
  ) {
    return next(
      new AppError(
        "Invalid email provider. Supported: sendgrid, mailgun, gmail, smtp",
        400
      )
    );
  }

  // Validate mailgun domain if provider is mailgun
  if (
    provider === "mailgun" &&
    !mailgunDomain &&
    !agency.agencySettings?.emailSettings?.mailgunDomain
  ) {
    return next(
      new AppError("Mailgun domain is required for Mailgun provider", 400)
    );
  }

  // Build update object
  const updateFields = {};

  if (provider !== undefined) {
    updateFields["agencySettings.emailSettings.provider"] = provider;
  }

  // Only update API key if provided (not empty string)
  if (apiKey && apiKey.trim()) {
    updateFields["agencySettings.emailSettings.apiKey"] = apiKey.trim();
  }

  if (mailgunDomain !== undefined) {
    updateFields["agencySettings.emailSettings.mailgunDomain"] = mailgunDomain;
  }

  // Gmail specific fields
  if (gmailEmail !== undefined) {
    updateFields["agencySettings.emailSettings.gmailEmail"] = gmailEmail;
  }

  if (gmailAppPassword && gmailAppPassword.trim()) {
    updateFields["agencySettings.emailSettings.gmailAppPassword"] =
      gmailAppPassword.trim();
  }

  // SMTP specific fields
  if (smtp) {
    if (smtp.host !== undefined) {
      updateFields["agencySettings.emailSettings.smtp.host"] = smtp.host;
    }
    if (smtp.port !== undefined) {
      updateFields["agencySettings.emailSettings.smtp.port"] = smtp.port;
    }
    if (smtp.secure !== undefined) {
      updateFields["agencySettings.emailSettings.smtp.secure"] = smtp.secure;
    }
    if (smtp.username !== undefined) {
      updateFields["agencySettings.emailSettings.smtp.username"] =
        smtp.username;
    }
    if (smtp.password && smtp.password.trim()) {
      updateFields["agencySettings.emailSettings.smtp.password"] =
        smtp.password.trim();
    }
  }

  if (fromEmail !== undefined) {
    updateFields["agencySettings.emailSettings.fromEmail"] = fromEmail;
  }

  if (fromName !== undefined) {
    updateFields["agencySettings.emailSettings.fromName"] = fromName;
  }

  if (replyTo !== undefined) {
    updateFields["agencySettings.emailSettings.replyTo"] = replyTo;
  }

  // Update branding fields if provided
  if (branding) {
    if (branding.logoUrl !== undefined) {
      updateFields["agencySettings.emailSettings.branding.logoUrl"] =
        branding.logoUrl;
    }
    if (branding.primaryColor !== undefined) {
      updateFields["agencySettings.emailSettings.branding.primaryColor"] =
        branding.primaryColor;
    }
    if (branding.secondaryColor !== undefined) {
      updateFields["agencySettings.emailSettings.branding.secondaryColor"] =
        branding.secondaryColor;
    }
    if (branding.footerText !== undefined) {
      updateFields["agencySettings.emailSettings.branding.footerText"] =
        branding.footerText;
    }
    if (branding.companyName !== undefined) {
      updateFields["agencySettings.emailSettings.branding.companyName"] =
        branding.companyName;
    }
    if (branding.website !== undefined) {
      updateFields["agencySettings.emailSettings.branding.website"] =
        branding.website;
    }
    if (branding.supportEmail !== undefined) {
      updateFields["agencySettings.emailSettings.branding.supportEmail"] =
        branding.supportEmail;
    }
  }

  // Determine if configured
  const hasProvider =
    provider || agency.agencySettings?.emailSettings?.provider;
  let isConfigured = false;

  if (hasProvider === "sendgrid" || hasProvider === "mailgun") {
    const hasApiKey =
      (apiKey && apiKey.trim()) || agency.agencySettings?.emailSettings?.apiKey;
    isConfigured = !!(hasProvider && hasApiKey);
  } else if (hasProvider === "gmail") {
    const hasGmailEmail =
      gmailEmail || agency.agencySettings?.emailSettings?.gmailEmail;
    const hasGmailPassword =
      (gmailAppPassword && gmailAppPassword.trim()) ||
      agency.agencySettings?.emailSettings?.gmailAppPassword;
    isConfigured = !!(hasGmailEmail && hasGmailPassword);
  } else if (hasProvider === "smtp") {
    const existingSmtp = agency.agencySettings?.emailSettings?.smtp;
    const smtpHost = smtp?.host || existingSmtp?.host;
    const smtpPort = smtp?.port !== undefined ? smtp.port : existingSmtp?.port;
    const smtpUsername = smtp?.username || existingSmtp?.username;
    const smtpPassword =
      (smtp?.password && smtp.password.trim()) || existingSmtp?.password;
    isConfigured = !!(smtpHost && smtpPort && smtpUsername && smtpPassword);
  }

  updateFields["agencySettings.emailSettings.isConfigured"] = isConfigured;

  // Update agency
  const updatedAgency = await User.findByIdAndUpdate(
    agencyId,
    { $set: updateFields },
    { new: true }
  );

  const emailSettings = updatedAgency.agencySettings?.emailSettings || {};

  // Return updated settings (without API key)
  const safeSettings = {
    provider: emailSettings.provider || null,
    hasApiKey: !!emailSettings.apiKey,
    mailgunDomain: emailSettings.mailgunDomain || null,
    gmailEmail: emailSettings.gmailEmail || null,
    hasGmailAppPassword: !!emailSettings.gmailAppPassword,
    smtp: emailSettings.smtp
      ? {
          host: emailSettings.smtp.host || null,
          port: emailSettings.smtp.port || null,
          secure:
            emailSettings.smtp.secure !== undefined
              ? emailSettings.smtp.secure
              : true,
          username: emailSettings.smtp.username || null,
          hasPassword: !!emailSettings.smtp.password,
        }
      : null,
    fromEmail: emailSettings.fromEmail || null,
    fromName: emailSettings.fromName || null,
    replyTo: emailSettings.replyTo || null,
    branding: emailSettings.branding || {},
    isConfigured: emailSettings.isConfigured || false,
    lastTestedAt: emailSettings.lastTestedAt || null,
    testStatus: emailSettings.testStatus || null,
  };

  return successResponse(
    res,
    safeSettings,
    "Email settings updated successfully"
  );
});

/**
 * Verify email provider credentials
 * POST /api/v1/agency/email-settings/verify
 */
exports.verifyProvider = catchAsync(async (req, res, next) => {
  const agencyId = req.user?.id;

  if (!agencyId) {
    return next(new AppError("Authentication required", 401));
  }

  const {
    provider,
    apiKey,
    mailgunDomain,
    gmailEmail,
    gmailAppPassword,
    smtp,
  } = req.body;

  if (!provider) {
    return next(new AppError("Provider is required", 400));
  }

  if (provider === "gmail") {
    if (!gmailEmail || !gmailAppPassword) {
      return next(
        new AppError("Gmail email and App Password are required", 400)
      );
    }
  } else if (provider === "smtp") {
    if (!smtp?.host || !smtp?.port || !smtp?.username || !smtp?.password) {
      return next(
        new AppError(
          "SMTP host, port, username, and password are required",
          400
        )
      );
    }
  } else {
    if (!apiKey) {
      return next(new AppError("API key is required", 400));
    }
  }

  if (provider === "mailgun" && !mailgunDomain) {
    return next(new AppError("Mailgun domain is required", 400));
  }

  const result = await verifyCredentials(
    provider,
    apiKey,
    mailgunDomain,
    gmailEmail,
    gmailAppPassword,
    smtp
  );

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: result.error || "Verification failed",
      data: result,
    });
  }

  return successResponse(
    res,
    result,
    "Provider credentials verified successfully"
  );
});

/**
 * Send test email
 * POST /api/v1/agency/email-settings/test
 */
exports.sendTest = catchAsync(async (req, res, next) => {
  const agencyId = req.user?.id;

  if (!agencyId) {
    return next(new AppError("Authentication required", 401));
  }

  const agency = await User.findById(agencyId).select(
    "+agencySettings.emailSettings.apiKey +agencySettings.emailSettings.gmailAppPassword +agencySettings.emailSettings.smtp.password"
  );

  if (!agency || agency.role !== "agency") {
    return next(new AppError("Agency not found", 404));
  }

  const { to } = req.body;
  const recipientEmail = to || agency.email;

  const emailSettings = agency.agencySettings?.emailSettings;

  if (!emailSettings?.provider) {
    return next(
      new AppError(
        "Email provider not configured. Please configure provider first.",
        400
      )
    );
  }

  // Validate provider-specific credentials
  if (emailSettings.provider === "gmail") {
    if (!emailSettings.gmailEmail || !emailSettings.gmailAppPassword) {
      return next(
        new AppError("Gmail email and App Password not configured.", 400)
      );
    }
  } else if (emailSettings.provider === "smtp") {
    if (
      !emailSettings.smtp?.host ||
      !emailSettings.smtp?.port ||
      !emailSettings.smtp?.username ||
      !emailSettings.smtp?.password
    ) {
      return next(new AppError("SMTP configuration incomplete.", 400));
    }
  } else {
    if (!emailSettings.apiKey) {
      return next(new AppError("Email provider API key not configured.", 400));
    }
  }

  const result = await sendTestEmail({
    provider: emailSettings.provider,
    apiKey: emailSettings.apiKey,
    mailgunDomain: emailSettings.mailgunDomain,
    gmailEmail: emailSettings.gmailEmail,
    gmailAppPassword: emailSettings.gmailAppPassword,
    smtpConfig: emailSettings.smtp,
    to: recipientEmail,
    fromEmail: emailSettings.fromEmail || agency.email,
    fromName:
      emailSettings.fromName ||
      agency.agencySettings?.branding?.companyName ||
      "CallBrain",
  });

  // Update test status
  await User.findByIdAndUpdate(agencyId, {
    $set: {
      "agencySettings.emailSettings.lastTestedAt": new Date(),
      "agencySettings.emailSettings.testStatus": result.success
        ? "success"
        : "failed",
    },
  });

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: result.error || "Test email failed",
      data: result,
    });
  }

  return successResponse(
    res,
    { ...result, sentTo: recipientEmail },
    "Test email sent successfully"
  );
});

/**
 * Reset email settings to defaults
 * DELETE /api/v1/agency/email-settings
 */
exports.resetEmailSettings = catchAsync(async (req, res, next) => {
  const agencyId = req.user?.id;

  if (!agencyId) {
    return next(new AppError("Authentication required", 401));
  }

  const agency = await User.findById(agencyId);

  if (!agency || agency.role !== "agency") {
    return next(new AppError("Agency not found", 404));
  }

  // Reset to defaults
  await User.findByIdAndUpdate(agencyId, {
    $set: {
      "agencySettings.emailSettings": {
        provider: null,
        apiKey: null,
        mailgunDomain: null,
        gmailEmail: null,
        gmailAppPassword: null,
        smtp: {
          host: null,
          port: null,
          secure: true,
          username: null,
          password: null,
        },
        fromEmail: null,
        fromName: null,
        replyTo: null,
        branding: {
          logoUrl: null,
          primaryColor: "#4F46E5",
          secondaryColor: "#10B981",
          footerText: null,
          companyName: null,
          website: null,
          supportEmail: null,
        },
        isConfigured: false,
        lastTestedAt: null,
        testStatus: null,
      },
    },
  });

  return successResponse(res, {}, "Email settings reset to defaults");
});

/**
 * Preview email template
 * GET /api/v1/agency/email-settings/preview
 */
exports.previewEmail = catchAsync(async (req, res, next) => {
  const agencyId = req.user?.id;

  if (!agencyId) {
    return next(new AppError("Authentication required", 401));
  }

  const agency = await User.findById(agencyId);

  if (!agency || agency.role !== "agency") {
    return next(new AppError("Agency not found", 404));
  }

  try {
    const result = await previewTemplate({
      agencyId,
      templateName: "client-invitation-branded",
      sampleData: {
        clientName: "John Doe",
        clientEmail: "john@example.com",
        inviteLink: "https://example.com/register?token=sample123",
      },
    });

    return successResponse(res, result, "Email preview generated successfully");
  } catch (error) {
    return next(
      new AppError(error.message || "Failed to generate preview", 500)
    );
  }
});

/**
 * Upload email logo
 * POST /api/v1/agency/email-settings/logo
 */
exports.uploadLogo = catchAsync(async (req, res, next) => {
  const agencyId = req.user?.id;

  if (!agencyId) {
    return next(new AppError("Authentication required", 401));
  }

  if (!req.file) {
    return next(new AppError("No file uploaded", 400));
  }

  const agency = await User.findById(agencyId);

  if (!agency || agency.role !== "agency") {
    return next(new AppError("Agency not found", 404));
  }

  // Get file URL (assuming multer is configured to save files)
  const baseUrl =
    process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 4000}`;
  const logoUrl = `${baseUrl}/uploads/public/${req.file.filename}`;

  // Update logo URL
  await User.findByIdAndUpdate(agencyId, {
    $set: {
      "agencySettings.emailSettings.branding.logoUrl": logoUrl,
    },
  });

  return successResponse(res, { logoUrl }, "Email logo uploaded successfully");
});
