const User = require("../models/user");
const Subscription = require("../models/Subscription");
const AgencyPlan = require("../models/AgencyPlan");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");
const bcrypt = require("bcryptjs");
const dns = require("dns").promises;
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const crypto = require("crypto");
const BuiltInToolsService = require("../services/builtInToolsService");
const Retell = require("retell-sdk");

const {
  initializeRetellToolsForUser,
} = require("../services/retell/retellBuiltInTools");
const { default: axios } = require("axios");
const {
  sendClientInvitation,
  sendClientPasswordReset,
} = require("../services/email/brandedEmailService");

// Utility to mask API keys (show only last 4 chars, rest as asterisks)
function maskApiKey(key) {
  if (!key || typeof key !== "string") return null;
  if (key.length <= 4) return "****";
  return "*".repeat(key.length - 4) + key.slice(-4);
}

/**
 * Get agency settings
 */
exports.getSettings = catchAsync(async (req, res, next) => {
  const agency = await User.findById(req.user.id);

  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  if (agency.role !== "agency") {
    return next(new AppError("Only agencies can access these settings", 403));
  }

  return successResponse(
    res,
    {
      selectedProvider: agency.agencySettings.selectedProvider,
      hasVapiKey: !!agency.agencySettings.apiKeys.vapiApiKey,
      maskedVapiKey: agency.agencySettings.apiKeys.vapiApiKey
        ? maskApiKey(agency.agencySettings.apiKeys.vapiApiKey)
        : null,
      hasRetellKey: !!agency.agencySettings.apiKeys.retellApiKey,
      maskedRetellKey: agency.agencySettings.apiKeys.retellApiKey
        ? maskApiKey(agency.agencySettings.apiKeys.retellApiKey)
        : null,
      hasRetellWebhookSecret: !!agency.agencySettings.apiKeys.retellWebhookSecret,
      maskedRetellWebhookSecret: agency.agencySettings.apiKeys.retellWebhookSecret
        ? maskApiKey(agency.agencySettings.apiKeys.retellWebhookSecret)
        : null,
      isConfigured: agency.agencySettings.isConfigured,
      elevenLabsEnabled: agency.agencySettings.elevenLabsEnabled || false,
      retellSipUrl: agency.agencySettings.retellSipUrl || null,
    },
    "Agency settings retrieved successfully"
  );
});

exports.createClient = catchAsync(async (req, res, next) => {
  const { email, password, locationId, agentProvider } = req.body;

  // Validate required fields
  if (!email || !password || !locationId || !agentProvider) {
    return next(
      new AppError(
        "Email, password, agent provider and locationId are required",
        400
      )
    );
  }

  // Check if email already exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return next(new AppError("Email already exists", 400));
  }

  // Check if locationId is already assigned to another client in the same agency
  const existingClientWithLocationId = await User.findOne({
    agencyId: req.user._id,
    role: "client",
    locationId: locationId.trim(),
  });

  if (existingClientWithLocationId) {
    return next(
      new AppError(
        `This location ID is already assigned to client: ${existingClientWithLocationId.email}. Each location ID can only be assigned to one client.`,
        400
      )
    );
  }

  // Validate agentProvider against agency's configured providers
  if (!["vapi", "retell"].includes(agentProvider)) {
    return next(
      new AppError(
        "Invalid agent provider. Must be either 'vapi' or 'retell'",
        400
      )
    );
  }

  // Get agency to check configured providers
  const agency = await User.findById(req.user._id);
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Check if agency has the API key for the selected provider
  const hasVapiKey = !!agency.agencySettings?.apiKeys?.vapiApiKey;
  const hasRetellKey = !!agency.agencySettings?.apiKeys?.retellApiKey;

  if (agentProvider === "vapi" && !hasVapiKey) {
    return next(
      new AppError(
        "Vapi provider is not configured for this agency. Please configure Vapi API key in agency settings first.",
        400
      )
    );
  }

  if (agentProvider === "retell" && !hasRetellKey) {
    return next(
      new AppError(
        "Retell provider is not configured for this agency. Please configure Retell API key in agency settings first.",
        400
      )
    );
  }

  // Generate invitation token for secure password setup
  const invitationToken = crypto.randomBytes(32).toString("hex");
  const invitationTokenExpires = new Date();
  invitationTokenExpires.setDate(invitationTokenExpires.getDate() + 7); // 7 days expiry

  // Create client user with temporary password (will be changed via invitation)
  // Use a random secure password that client will never know
  const tempPassword = crypto.randomBytes(16).toString("hex");
  const client = new User({
    email,
    passwordHash: tempPassword, // Temporary password - client will set their own
    role: "client",
    agencyId: req.user._id,
    locationId: locationId.trim(),
    agentProvider,
    isActive: true,
    invitationToken,
    invitationTokenExpires,
    emailVerified: false, // Will be verified when they accept invitation
  });
  await client.save();

  // Send branded invitation email
  try {
    // Agency already fetched above, reuse it

    // Determine agency domain for invite link
    let inviteBaseUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    if (agency) {
      const activeDomain =
        agency.activeDomainType === "custom"
          ? agency.connectedDomain
          : agency.customDomain;
      if (activeDomain) {
        const protocol =
          process.env.NODE_ENV === "production" ? "https" : "http";
        inviteBaseUrl = `${protocol}://${activeDomain}`;
      }
    }

    const inviteLink = `${inviteBaseUrl}/accept-invitation/${invitationToken}`;
    const clientName = email.split("@")[0]; // Use email prefix as name

    await sendClientInvitation({
      agencyId: req.user._id.toString(),
      clientEmail: email,
      clientName,
      inviteLink,
      // No temporary password - client will set their own via token
    });

    console.log(`[Agency] Invitation email sent to ${email}`);
  } catch (emailError) {
    // Don't fail client creation if email fails
    console.error(
      "[Agency] Failed to send invitation email:",
      emailError.message
    );
  }

  return successResponse(
    res,
    {
      client: {
        id: client._id,
        email: client.email,
        locationId: client.locationId,
        agentProvider: client.agentProvider,
      },
    },
    "Client created successfully",
    201
  );
});

/**
 * Resend invitation email to an existing client
 * POST /api/v1/agency/clients/:clientId/resend-invitation
 */
exports.resendClientInvitation = catchAsync(async (req, res, next) => {
  const { clientId } = req.params;
  const { id: agencyId } = req.user;

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return next(new AppError("Invalid client ID format", 400));
  }

  // Find the client and verify ownership
  const client = await User.findOne({
    _id: clientId,
    agencyId: agencyId,
    role: "client",
  });

  if (!client) {
    return next(
      new AppError("Client not found or you don't have permission", 404)
    );
  }

  // Get agency for domain and branding
  const agency = await User.findById(agencyId);
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Generate new invitation token (invalidate old one)
  const invitationToken = crypto.randomBytes(32).toString("hex");
  const invitationTokenExpires = new Date();
  invitationTokenExpires.setDate(invitationTokenExpires.getDate() + 7); // 7 days expiry

  // Update client with new invitation token
  client.invitationToken = invitationToken;
  client.invitationTokenExpires = invitationTokenExpires;
  await client.save();

  // Determine agency domain for invite link
  let inviteBaseUrl = process.env.FRONTEND_URL || "http://localhost:3000";
  const activeDomain =
    agency.activeDomainType === "custom"
      ? agency.connectedDomain
      : agency.customDomain;
  if (activeDomain) {
    const protocol = process.env.NODE_ENV === "production" ? "https" : "http";
    inviteBaseUrl = `${protocol}://${activeDomain}`;
  }

  const inviteLink = `${inviteBaseUrl}/accept-invitation/${invitationToken}`;
  const clientName = client.email.split("@")[0]; // Use email prefix as name

  // Send branded invitation email
  try {
    await sendClientInvitation({
      agencyId: agencyId.toString(),
      clientEmail: client.email,
      clientName,
      inviteLink,
      // No temporary password - client will set their own via token
    });

    console.log(`[Agency] Invitation email resent to ${client.email}`);

    return successResponse(
      res,
      {
        message: "Invitation email sent successfully",
        email: client.email,
      },
      "Invitation email sent successfully"
    );
  } catch (emailError) {
    console.error(
      "[Agency] Failed to resend invitation email:",
      emailError.message
    );
    return next(
      new AppError(
        `Failed to send invitation email: ${emailError.message}`,
        500
      )
    );
  }
});

/**
 * Verify invitation token and get client info
 * GET /api/v1/agency/verify-invitation/:token
 */
exports.verifyInvitationToken = catchAsync(async (req, res, next) => {
  const { token } = req.params;

  if (!token) {
    return next(new AppError("Invitation token is required", 400));
  }

  // Find client with this invitation token
  const client = await User.findOne({
    invitationToken: token,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Invalid or expired invitation token", 400));
  }

  // Check if token is expired
  if (
    !client.invitationTokenExpires ||
    new Date() > client.invitationTokenExpires
  ) {
    return next(
      new AppError(
        "Invitation token has expired. Please request a new invitation.",
        400
      )
    );
  }

  // Return client info (email only for security)
  return successResponse(
    res,
    {
      email: client.email,
      token: token, // Return token for frontend to use
    },
    "Invitation token is valid"
  );
});

/**
 * Accept invitation and set password
 * POST /api/v1/agency/accept-invitation/:token
 */
exports.acceptInvitation = catchAsync(async (req, res, next) => {
  const { token } = req.params;
  const { password } = req.body;

  if (!token) {
    return next(new AppError("Invitation token is required", 400));
  }

  if (!password) {
    return next(new AppError("Password is required", 400));
  }

  if (password.length < 8) {
    return next(
      new AppError("Password must be at least 8 characters long", 400)
    );
  }

  // Find client with this invitation token
  const client = await User.findOne({
    invitationToken: token,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Invalid or expired invitation token", 400));
  }

  // Check if token is expired
  if (
    !client.invitationTokenExpires ||
    new Date() > client.invitationTokenExpires
  ) {
    return next(
      new AppError(
        "Invitation token has expired. Please request a new invitation.",
        400
      )
    );
  }

  // Update password and clear invitation token
  client.passwordHash = password; // Pre-save middleware will hash it
  client.invitationToken = null;
  client.invitationTokenExpires = null;
  client.emailVerified = true; // Mark email as verified when they accept
  client.isActive = true; // Ensure client is active
  await client.save();

  return successResponse(
    res,
    {
      email: client.email,
      message: "Password set successfully. You can now log in.",
    },
    "Invitation accepted successfully. You can now log in."
  );
});

/**
 * Client forgot password (public endpoint - no auth required)
 * POST /api/v1/agency/forgot-password
 */
exports.clientForgotPassword = catchAsync(async (req, res, next) => {
  const { email } = req.body;

  if (!email) {
    return next(new AppError("Email address is required", 400));
  }

  // Find client by email
  const client = await User.findOne({
    email: email.toLowerCase(),
    role: "client",
  });

  if (!client) {
    // For security, use the same message even if client doesn't exist
    return successResponse(
      res,
      { email },
      "If an account exists with this email, a password reset link will be sent."
    );
  }

  // Check if client has an agency
  if (!client.agencyId) {
    return next(
      new AppError("Client account is not associated with an agency", 400)
    );
  }

  // Get agency for branding and domain
  const agency = await User.findById(client.agencyId);
  if (!agency || agency.role !== "agency") {
    return next(new AppError("Agency not found", 404));
  }

  // Generate reset token
  const resetToken = crypto.randomBytes(32).toString("hex");
  client.passwordResetToken = resetToken;
  client.passwordResetExpires = new Date();
  client.passwordResetExpires.setHours(
    client.passwordResetExpires.getHours() + 24
  ); // 24 hours
  await client.save();

  // Determine agency domain for reset link
  let resetBaseUrl = process.env.FRONTEND_URL || "http://localhost:3000";
  const activeDomain =
    agency.activeDomainType === "custom"
      ? agency.connectedDomain
      : agency.customDomain;
  if (activeDomain) {
    const protocol = process.env.NODE_ENV === "production" ? "https" : "http";
    resetBaseUrl = `${protocol}://${activeDomain}`;
  }

  const resetLink = `${resetBaseUrl}/reset-password/${resetToken}`;
  const clientName = client.email.split("@")[0];

  // Send branded password reset email
  try {
    await sendClientPasswordReset({
      agencyId: agency._id.toString(),
      clientEmail: client.email,
      clientName,
      resetLink,
    });

    console.log(
      `[Agency] Password reset email sent to ${client.email} for agency ${agency._id}`
    );

    return successResponse(
      res,
      { email: client.email },
      "Password reset instructions sent to your email"
    );
  } catch (emailError) {
    // If email fails, clear the reset token
    client.passwordResetToken = null;
    client.passwordResetExpires = null;
    await client.save();

    console.error(
      "[Agency] Failed to send password reset email:",
      emailError.message
    );
    return next(new AppError("Error sending password reset email", 500));
  }
});

/**
 * Client reset password (public endpoint - no auth required)
 * POST /api/v1/agency/reset-password/:token
 */
exports.clientResetPassword = catchAsync(async (req, res, next) => {
  const { token } = req.params;
  const { password } = req.body;

  if (!token) {
    return next(new AppError("Reset token is required", 400));
  }

  if (!password) {
    return next(new AppError("New password is required", 400));
  }

  if (password.length < 8) {
    return next(
      new AppError("Password must be at least 8 characters long", 400)
    );
  }

  // Find client with this reset token
  const client = await User.findOne({
    passwordResetToken: token,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Invalid or expired reset token", 400));
  }

  // Check if token is expired
  if (
    !client.passwordResetExpires ||
    new Date() > client.passwordResetExpires
  ) {
    return next(
      new AppError(
        "Reset token has expired. Please request a new password reset.",
        400
      )
    );
  }

  // Update password and clear reset token (let pre-save middleware handle hashing)
  client.passwordHash = password; // Pass plain password - middleware will hash it
  client.passwordResetToken = null;
  client.passwordResetExpires = null;
  client.jwtVersion = (client.jwtVersion || 0) + 1; // Invalidate existing sessions
  client.passwordChangedAt = new Date();
  await client.save();

  return successResponse(
    res,
    { email: client.email },
    "Password reset successful. You can now log in with your new password."
  );
});

/**
 * Update client locationId
 * PUT /api/v1/agency/clients/:clientId/locationId
 */
exports.updateClientLocationId = catchAsync(async (req, res, next) => {
  const { clientId } = req.params;
  const { locationId } = req.body;
  const { id: agencyId } = req.user;

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return next(new AppError("Invalid client ID format", 400));
  }

  // Validate required field
  if (!locationId) {
    return next(new AppError("Location ID is required", 400));
  }

  // Find client and ensure it belongs to agency
  const client = await User.findOne({
    _id: clientId,
    agencyId: agencyId,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Client not found or not authorized", 404));
  }

  // Check if locationId is already assigned to another client in the same agency (excluding current client)
  const existingClientWithLocationId = await User.findOne({
    agencyId: agencyId,
    role: "client",
    locationId: locationId.trim(),
    _id: { $ne: clientId }, // Exclude the current client being updated
  });

  if (existingClientWithLocationId) {
    return next(
      new AppError(
        `This location ID is already assigned to client: ${existingClientWithLocationId.email}. Each location ID can only be assigned to one client.`,
        400
      )
    );
  }

  // Update locationId
  client.locationId = locationId.trim();
  await client.save();

  return successResponse(
    res,
    {
      client: {
        id: client._id,
        email: client.email,
        locationId: client.locationId,
      },
    },
    "Client location ID updated successfully"
  );
});

/**
 * Upload favicon for authenticated agency
 * POST /api/v1/agency/favicon/upload
 * This endpoint handles favicon file uploads
 */
exports.uploadFavicon = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated and is an agency
  if (!req.user || req.user.role !== "agency") {
    return next(new AppError("Agency access required", 403));
  }

  if (!req.file) {
    return next(new AppError("No favicon file uploaded", 400));
  }

  // Validate file type (only images)
  const supportedTypes = [
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/x-icon",
    "image/vnd.microsoft.icon",
  ];

  if (!supportedTypes.includes(req.file.mimetype)) {
    fs.unlinkSync(req.file.path);
    return next(
      new AppError(
        "Unsupported file type. Please upload PNG, JPG, or ICO files",
        400
      )
    );
  }

  // Validate file size (max 1MB for favicons)
  const maxFileSize = 1 * 1024 * 1024; // 1MB
  if (req.file.size > maxFileSize) {
    fs.unlinkSync(req.file.path);
    return next(new AppError("Favicon file size exceeds 1MB limit", 400));
  }

  try {
    // Generate public URL for the uploaded file
    const baseUrl = process.env.BASE_URL;
    const faviconUrl = `${baseUrl}/public/${req.file.filename}`;

    // Update agency's favicon in database
    const agency = await User.findById(req.user.id);
    if (!agency) {
      fs.unlinkSync(req.file.path);
      return next(new AppError("Agency not found", 404));
    }

    // Remove old favicon file if it exists
    if (agency.agencySettings.branding.favicon) {
      const oldFaviconPath = agency.agencySettings.branding.favicon.replace(
        `${baseUrl}/public/`,
        "uploads/public/"
      );
      const fullOldPath = path.join(process.cwd(), oldFaviconPath);
      if (fs.existsSync(fullOldPath)) {
        fs.unlinkSync(fullOldPath);
      }
    }

    // Update favicon URL in database
    agency.agencySettings.branding.favicon = faviconUrl;
    await agency.save();

    return successResponse(
      res,
      {
        favicon: faviconUrl,
        filename: req.file.filename,
      },
      "Favicon uploaded successfully"
    );
  } catch (error) {
    // Clean up uploaded file on error
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    return next(
      new AppError(`Failed to upload favicon: ${error.message}`, 500)
    );
  }
});

exports.uploadLogo = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated and is an agency
  if (!req.user || req.user.role !== "agency") {
    return next(new AppError("Agency access required", 403));
  }

  if (!req.file) {
    return next(new AppError("No logo file uploaded", 400));
  }

  // Validate file type (only images)
  const supportedTypes = [
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/svg+xml",
  ];

  if (!supportedTypes.includes(req.file.mimetype)) {
    fs.unlinkSync(req.file.path);
    return next(
      new AppError(
        "Unsupported file type. Please upload PNG, JPG, or SVG files",
        400
      )
    );
  }

  // Validate file size (max 5MB for logos)
  const maxFileSize = 5 * 1024 * 1024; // 5MB
  if (req.file.size > maxFileSize) {
    fs.unlinkSync(req.file.path);
    return next(new AppError("Logo file size exceeds 5MB limit", 400));
  }

  try {
    // Generate public URL for the uploaded file
    const baseUrl = process.env.BASE_URL;
    const logoUrl = `${baseUrl}/public/${req.file.filename}`;

    // Update agency's logo in database
    const agency = await User.findById(req.user.id);
    if (!agency) {
      fs.unlinkSync(req.file.path);
      return next(new AppError("Agency not found", 404));
    }

    // Remove old logo file if it exists
    if (agency.agencySettings.branding.logo) {
      const oldLogoPath = agency.agencySettings.branding.logo.replace(
        `${baseUrl}/public/`,
        "uploads/public/"
      );
      const fullOldPath = path.join(process.cwd(), oldLogoPath);
      if (fs.existsSync(fullOldPath)) {
        fs.unlinkSync(fullOldPath);
      }
    }

    // Update logo URL in database
    agency.agencySettings.branding.logo = logoUrl;
    await agency.save();

    return successResponse(
      res,
      {
        logo: logoUrl,
        filename: req.file.filename,
      },
      "Logo uploaded successfully"
    );
  } catch (error) {
    // Clean up uploaded file on error
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    return next(new AppError(`Failed to upload logo: ${error.message}`, 500));
  }
});

/**
 * Get whitelabel settings by domain (public endpoint)
 * GET /api/v1/agency/whitelabel/:domain
 * Used by Next.js server-side to check if domain exists and get branding
 */
exports.getWhitelabelByDomain = catchAsync(async (req, res, next) => {
  const { domain } = req.params;
  if (!domain) {
    return next(new AppError("Domain parameter is required", 400));
  }

  // Normalize domain
  const normalizedDomain = domain.toLowerCase().replace(/^www\./, "");

  // Get platform domain (exact domain like app.callbrain.io)
  const platformDomain = (process.env.PLATFORM_DOMAIN || "app.callbrain.io")
    .toLowerCase()
    .trim();

  // Get base domain (for agency subdomains like callbrain.io)
  const baseDomain = (process.env.BASE_DOMAIN || "callbrain.io")
    .toLowerCase()
    .trim();

  // Check if this is the exact platform domain
  if (normalizedDomain === platformDomain) {
    return successResponse(
      res,
      {
        domain: normalizedDomain,
        isPlatformDomain: true,
        agency: null,
      },
      "Platform domain"
    );
  }

  // Check if it's a subdomain of base domain (e.g., demo.callbrain.io)
  if (normalizedDomain.endsWith(`.${baseDomain}`)) {
    const agency = await User.findOne({
      customDomain: normalizedDomain,
      role: "agency",
      isActive: true,
    });

    if (agency) {
      // Agency found with this platform subdomain
      return successResponse(
        res,
        {
          domain: normalizedDomain,
          agency: {
            id: agency._id,
            email: agency.email,
            activeDomain: agency.customDomain,
            activeDomainType: agency.activeDomainType || "platform",
            branding: agency.agencySettings?.branding || {},
          },
        },
        "Agency found"
      );
    }

    // Platform subdomain but no agency found - return 404
    return next(new AppError(`No agency found for domain: ${domain}`, 404));
  }

  // Not a platform domain - look for agency with custom domain
  const agency = await User.findOne({
    connectedDomain: normalizedDomain,
    role: "agency",
    isActive: true,
  });

  if (!agency) {
    return next(new AppError(`No agency found for domain: ${domain}`, 404));
  }

  // Custom domain found
  return successResponse(
    res,
    {
      domain: normalizedDomain,
      agency: {
        id: agency._id,
        email: agency.email,
        activeDomain: agency.connectedDomain,
        activeDomainType: agency.activeDomainType || "custom",
        domainConnection: agency.domainConnection,
        branding: {
          companyName: agency.agencySettings.branding.companyName,
          logo: agency.agencySettings.branding.logo,
          primaryColor: agency.agencySettings.branding.primaryColor,
          secondaryColor: agency.agencySettings.branding.secondaryColor,
          theme: agency.agencySettings.branding.theme,
          favicon: agency.agencySettings.branding.favicon,
          websiteTitle: agency.agencySettings.branding.websiteTitle,
          loginLogo: agency.agencySettings.branding.loginLogo,
          customCss: agency.agencySettings.branding.customCss,
          loaderType: agency.agencySettings.branding.loaderType,
          loaderSize: agency.agencySettings.branding.loaderSize,
        },
      },
      accessControl: {
        allowedRoles: ["agency", "client"],
        isPlatformDomain: false, // Custom domain
        agencyId: agency._id,
      },
    },
    "Agency whitelabel info retrieved successfully"
  );
});

async function validateRetellApiKey(retellApiKey) {
  if (!retellApiKey) throw new Error("Missing Retell API key");

  const retell = new Retell({ apiKey: retellApiKey });

  try {
    // We intentionally call List Agents — safe, no side effects
    await retell.agent.list();

    // If no exception — key is valid ✅
    return true;
  } catch (error) {
    throw new Error("Invalid Retell API key");
  }
}

/**
 * Update agency settings
 */
exports.updateSettings = catchAsync(async (req, res, next) => {
  const { selectedProvider, apiKeys, elevenLabsEnabled, retellSipUrl } =
    req.body;

  // Validate required fields
  if (!selectedProvider) {
    return next(new AppError("Selected provider is required", 400));
  }

  if (!["vapi", "retell"].includes(selectedProvider)) {
    return next(
      new AppError('Provider must be either "vapi" or "retell"', 400)
    );
  }

  if (!apiKeys) {
    return next(new AppError("API keys are required", 400));
  }

  // Validate elevenLabsEnabled if provided
  if (
    elevenLabsEnabled !== undefined &&
    typeof elevenLabsEnabled !== "boolean"
  ) {
    return next(new AppError("elevenLabsEnabled must be a boolean", 400));
  }

  // Validate API key for selected provider
  if (selectedProvider === "vapi" && !apiKeys.vapiApiKey) {
    return next(
      new AppError("Vapi API key is required when selecting Vapi provider", 400)
    );
  }

  if (selectedProvider === "retell" && !apiKeys.retellApiKey) {
    return next(
      new AppError(
        "Retell API key is required when selecting Retell provider",
        400
      )
    );
  }

  const agency = await User.findById(req.user.id);

  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  if (agency.role !== "agency") {
    return next(new AppError("Only agencies can update these settings", 403));
  }

  // ✅ OPTIMIZED FLOW: Try to install tools first, then save settings
  if (selectedProvider === "vapi" && apiKeys.vapiApiKey) {
    try {
      // Get agency's domain for webhook URL
      const serverUrl = `${process.env.BASE_URL}/api/v1/go/vapi/webhook`;

      // ✅ Try to install built-in tools first (this validates the API key)
      const createdTools = await BuiltInToolsService.installBuiltInTools(
        apiKeys.vapiApiKey,
        serverUrl,
        agency._id
      );

      // ✅ Only save settings if tool installation succeeds
      agency.agencySettings.selectedProvider = selectedProvider;
      agency.agencySettings.apiKeys = {
        ...agency.agencySettings.apiKeys,
        ...apiKeys,
      };
      agency.agencySettings.isConfigured = true;

      // Update elevenLabsEnabled if provided
      if (elevenLabsEnabled !== undefined) {
        agency.agencySettings.elevenLabsEnabled = elevenLabsEnabled;
      }

      // Update retellSipUrl if provided (whitelabel)
      if (retellSipUrl !== undefined) {
        agency.agencySettings.retellSipUrl = retellSipUrl || null;
      }

      await agency.save();
    } catch (error) {
      console.error(
        `❌ Failed to install built-in tools for agency ${agency._id}:`,
        error
      );

      // ✅ Don't save settings if tool installation fails
      return next(new AppError(`Invalid VAPI API key`, 400));
    }
  } else if (selectedProvider === "retell" && apiKeys.retellApiKey) {
    // Validate that webhook secret is provided
    if (!apiKeys.retellWebhookSecret || !apiKeys.retellWebhookSecret.trim()) {
      return next(
        new AppError(
          "Retell webhook secret is required for webhook verification",
          400
        )
      );
    }

    try {
      // Step 1: Validate key with Retell API
      await validateRetellApiKey(apiKeys.retellApiKey);

      // Step 2: Proceed to initialize built-in tools
      const createdTools = await initializeRetellToolsForUser(agency._id);

      // Step 3: Save settings if successful
      agency.agencySettings.selectedProvider = selectedProvider;
      agency.agencySettings.apiKeys = {
        ...agency.agencySettings.apiKeys,
        retellApiKey: apiKeys.retellApiKey,
        retellWebhookSecret: apiKeys.retellWebhookSecret,
      };
      agency.agencySettings.isConfigured = true;

      if (elevenLabsEnabled !== undefined) {
        agency.agencySettings.elevenLabsEnabled = elevenLabsEnabled;
      }

      // Update retellSipUrl if provided (whitelabel)
      if (retellSipUrl !== undefined) {
        agency.agencySettings.retellSipUrl = retellSipUrl || null;
      }

      await agency.save();

      console.log(
        `✅ Retell settings saved successfully for agency ${agency._id}`
      );
    } catch (error) {
      console.error(`❌ Retell setup failed for ${agency._id}:`, error.message);
      return next(new AppError(`Invalid Retell API key`, 400));
    }
  }

  return successResponse(
    res,
    {
      selectedProvider: agency.agencySettings.selectedProvider,
      hasVapiKey: !!agency.agencySettings.apiKeys.vapiApiKey,
      hasRetellKey: !!agency.agencySettings.apiKeys.retellApiKey,
      hasRetellWebhookSecret: !!agency.agencySettings.apiKeys.retellWebhookSecret,
      isConfigured: agency.agencySettings.isConfigured,
      elevenLabsEnabled: agency.agencySettings.elevenLabsEnabled || false,
      retellSipUrl: agency.agencySettings.retellSipUrl || null,
    },
    "Agency settings updated successfully"
  );
});

/**
 * Update ElevenLabs setting only
 */
exports.updateElevenLabsSetting = catchAsync(async (req, res, next) => {
  const { elevenLabsEnabled } = req.body;

  // Validate elevenLabsEnabled
  if (elevenLabsEnabled === undefined) {
    return next(new AppError("elevenLabsEnabled is required", 400));
  }

  if (typeof elevenLabsEnabled !== "boolean") {
    return next(new AppError("elevenLabsEnabled must be a boolean", 400));
  }

  const agency = await User.findById(req.user.id);

  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  if (agency.role !== "agency") {
    return next(new AppError("Only agencies can update these settings", 403));
  }

  // Update elevenLabsEnabled setting
  agency.agencySettings.elevenLabsEnabled = elevenLabsEnabled;
  await agency.save();

  return successResponse(
    res,
    {
      elevenLabsEnabled: agency.agencySettings.elevenLabsEnabled,
    },
    `ElevenLabs integration ${
      elevenLabsEnabled ? "enabled" : "disabled"
    } successfully`
  );
});

/**
 * Get agency clients
 */
exports.getClients = catchAsync(async (req, res, next) => {
  const agency = await User.findById(req.user.id);

  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  if (agency.role !== "agency") {
    return next(new AppError("Only agencies can access client list", 403));
  }

  const clients = await User.find({
    agencyId: req.user.id,
    role: "client",
  }).select(
    "email isActive clientSettings.isConfigured createdAt locationId agentProvider"
  );

  // Get subscription data for all clients
  const clientIds = clients.map((client) => client._id);
  const subscriptions = await Subscription.find({
    client_id: { $in: clientIds },
    plan_type: "client_plan",
  }).populate("client_plan_id");

  // Create a map of client_id to subscription data
  const subscriptionMap = {};
  subscriptions.forEach((sub) => {
    subscriptionMap[sub.client_id.toString()] = {
      status: sub.status,
      planName: sub.client_plan_id?.name || "No Plan",
      currentPeriodEnd: sub.current_period_end,
      trialEnd: sub.trial_end,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    };
  });

  return successResponse(
    res,
    {
      clients: clients.map((client) => {
        const subscription = subscriptionMap[client._id.toString()];
        return {
          id: client._id,
          email: client.email,
          isActive: client.isActive,
          hasConfiguredTwilio: client.clientSettings.isConfigured,
          joinedAt: client.createdAt,
          locationId: client.locationId,
          agentProvider: client.agentProvider,
          subscription: subscription || {
            status: "no_subscription",
            planName: "No Plan",
            currentPeriodEnd: null,
            trialEnd: null,
            cancelAtPeriodEnd: false,
          },
        };
      }),
      count: clients.length,
    },
    "Agency clients retrieved successfully"
  );
});

/**
 * Helper function to get agency client count
 * Can be used by other controllers
 */
exports.getAgencyClientCount = async (agencyId) => {
  const clientCount = await User.countDocuments({
    agencyId: agencyId,
    role: "client",
    isActive: true,
  });
  return clientCount;
};

/**
 * Get agency statistics
 */
exports.getAgencyStats = catchAsync(async (req, res, next) => {
  const agency = await User.findById(req.user.id);

  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  if (agency.role !== "agency") {
    return next(new AppError("Only agencies can access stats", 403));
  }

  // Get client count using helper function
  const clientCount = await exports.getAgencyClientCount(req.user.id);

  // Get active subscription
  const subscription = await Subscription.findOne({
    client_id: req.user.id,
    status: { $in: ["active", "trialing", "past_due"] },
    plan_type: "agency_plan",
  }).populate("agency_plan_id");

  let maxClients = 0;
  let planName = "No Active Plan";
  let subscriptionStatus = "No Subscription";
  let trialEnd = null;
  let isSubscribed = false;

  if (subscription && subscription.agency_plan_id) {
    const plan = subscription.agency_plan_id;
    maxClients = plan.limits?.max_clients || 0;
    planName = plan.name;
    subscriptionStatus = subscription.status;
    trialEnd = subscription.trial_end;
    isSubscribed = true;
  }

  return successResponse(
    res,
    {
      clientCount,
      maxClients,
      planName,
      subscriptionStatus,
      trialEnd,
      isSubscribed,
    },
    "Agency statistics retrieved successfully"
  );
});

/**
 * Get agency branding and settings for authenticated agency
 * This endpoint is used by the frontend to get agency-specific branding
 */
exports.getAgencyBranding = catchAsync(async (req, res, next) => {
  // Use authenticated user ID
  const userId = req.user.id;

  // Find agency by user ID
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Determine active domain based on activeDomainType
  const activeDomain =
    agency.activeDomainType === "custom"
      ? agency.connectedDomain
      : agency.customDomain;

  return successResponse(
    res,
    {
      agency: {
        id: agency._id,
        email: agency.email,
        activeDomain,
        activeDomainType: agency.activeDomainType,
        domainConnection: agency.domainConnection,
        branding: {
          companyName: agency.agencySettings.branding.companyName,
          logo: agency.agencySettings.branding.logo,
          primaryColor: agency.agencySettings.branding.primaryColor,
          secondaryColor: agency.agencySettings.branding.secondaryColor,
          theme: agency.agencySettings.branding.theme,
          favicon: agency.agencySettings.branding.favicon,
          websiteTitle: agency.agencySettings.branding.websiteTitle,
          loginLogo: agency.agencySettings.branding.loginLogo,
          customCss: agency.agencySettings.branding.customCss,
          loaderType: agency.agencySettings.branding.loaderType,
          loaderSize: agency.agencySettings.branding.loaderSize,
        },
      },
    },
    "Agency branding retrieved successfully"
  );
});

/**
 * Update agency branding and settings for authenticated agency
 * This endpoint is used by the frontend to update agency-specific branding
 */
exports.updateAgencyBranding = catchAsync(async (req, res, next) => {
  // Use authenticated user ID instead of domain
  const userId = req.user.id;

  // Only allow agencies to update their own branding
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  const {
    branding,
    favicon,
    websiteTitle,
    loginLogo,
    brandColor,
    customCss,
    loaderType,
    loaderSize,
  } = req.body;

  // Update branding object
  if (branding) {
    agency.agencySettings.branding = {
      ...agency.agencySettings.branding,
      ...branding,
    };
  }

  // Update individual whitelabel settings
  if (favicon !== undefined) {
    agency.agencySettings.branding.favicon = favicon;
  }
  if (websiteTitle !== undefined) {
    agency.agencySettings.branding.websiteTitle = websiteTitle;
  }
  if (loginLogo !== undefined) {
    agency.agencySettings.branding.loginLogo = loginLogo;
  }
  if (brandColor !== undefined) {
    agency.agencySettings.branding.primaryColor = brandColor;
  }
  if (customCss !== undefined) {
    agency.agencySettings.branding.customCss = customCss;
  }
  if (loaderType !== undefined) {
    agency.agencySettings.branding.loaderType = loaderType;
  }
  if (loaderSize !== undefined) {
    agency.agencySettings.branding.loaderSize = loaderSize;
  }

  // Note: Domain updates should be handled by domain controller endpoints
  // This endpoint only handles branding settings

  await agency.save();

  // Determine active domain based on activeDomainType
  const activeDomain =
    agency.activeDomainType === "custom"
      ? agency.connectedDomain
      : agency.customDomain;

  return successResponse(
    res,
    {
      agency: {
        id: agency._id,
        email: agency.email,
        activeDomain,
        activeDomainType: agency.activeDomainType,
        domainConnection: agency.domainConnection,
        branding: {
          companyName: agency.agencySettings.branding.companyName,
          logo: agency.agencySettings.branding.logo,
          primaryColor: agency.agencySettings.branding.primaryColor,
          secondaryColor: agency.agencySettings.branding.secondaryColor,
          theme: agency.agencySettings.branding.theme,
          favicon: agency.agencySettings.branding.favicon,
          websiteTitle: agency.agencySettings.branding.websiteTitle,
          loginLogo: agency.agencySettings.branding.loginLogo,
          customCss: agency.agencySettings.branding.customCss,
          loaderType: agency.agencySettings.branding.loaderType,
          loaderSize: agency.agencySettings.branding.loaderSize,
        },
        selectedProvider: agency.agencySettings.selectedProvider,
        stripeAccountId: agency.stripeAccountId,
        stripeAccountStatus: agency.stripeAccountStatus,
        stripeChargesEnabled: agency.stripeChargesEnabled,
        stripePayoutsEnabled: agency.stripePayoutsEnabled,
      },
    },
    "Agency branding updated successfully"
  );
});

/**
 * Verify domain ownership using DNS TXT record
 * This endpoint is used to verify that the agency owns the domain they want to connect
 */
exports.verifyDomainOwnership = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { domain } = req.body;

  if (!domain) {
    return next(new AppError("Domain is required", 400));
  }

  // Only allow agencies to verify domains
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Generate a unique verification token
  const verificationToken = `voice-agent-verification=${Math.random()
    .toString(36)
    .substring(2, 15)}`;

  // Store the verification token temporarily (you might want to use Redis for this)
  // For now, we'll store it in the agency record
  agency.agencySettings.domainVerificationToken = verificationToken;
  agency.agencySettings.domainToVerify = domain;
  await agency.save();

  return successResponse(
    res,
    {
      domain,
      verificationToken,
      instructions: [
        `Add a TXT record to your domain's DNS settings:`,
        `Name: @ (or your domain)`,
        `Value: ${verificationToken}`,
        `TTL: 300 (or default)`,
        `After adding the record, wait a few minutes for DNS propagation, then call the verify endpoint.`,
      ],
    },
    "Domain verification instructions"
  );
});

/**
 * Complete domain verification by checking DNS TXT record
 */
exports.completeDomainVerification = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { domain } = req.body;

  if (!domain) {
    return next(new AppError("Domain is required", 400));
  }

  // Only allow agencies to verify domains
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  const expectedToken = agency.agencySettings.domainVerificationToken;
  const domainToVerify = agency.agencySettings.domainToVerify;

  if (!expectedToken || domainToVerify !== domain) {
    return next(
      new AppError("No pending verification found for this domain", 400)
    );
  }

  // Check DNS TXT record using Node.js built-in DNS module
  try {
    const txtRecords = await dns.resolveTxt(domain);
    const hasToken = txtRecords.some((records) =>
      records.some((record) => record === expectedToken)
    );

    if (hasToken) {
      // Domain verified successfully
      agency.connectedDomain = domain;
      agency.agencySettings.domainVerificationToken = null;
      agency.agencySettings.domainToVerify = null;
      await agency.save();

      return successResponse(
        res,
        {
          domain,
          verified: true,
        },
        "Domain verified successfully"
      );
    } else {
      return next(
        new AppError(
          "Domain verification failed. Please check your DNS settings.",
          400
        )
      );
    }
  } catch (error) {
    return next(
      new AppError("Failed to verify domain. Please try again.", 500)
    );
  }
});

/**
 * Toggle client activation status
 * PATCH /api/v1/agency/clients/:clientId/status
 */
exports.toggleClientStatus = catchAsync(async (req, res, next) => {
  const { clientId } = req.params;
  const { id: agencyId } = req.user;

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return next(new AppError("Invalid client ID format", 400));
  }

  // Find client and ensure it belongs to agency
  const client = await User.findOne({
    _id: clientId,
    agencyId: agencyId,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Client not found or not authorized", 404));
  }

  // Toggle isActive status
  client.isActive = !client.isActive;
  await client.save();

  return successResponse(
    res,
    {
      client: {
        id: client._id,
        email: client.email,
        isActive: client.isActive,
      },
    },
    `Client ${client.isActive ? "activated" : "deactivated"} successfully`
  );
});

/**
 * Delete a client (hard delete with active subscription check)
 * DELETE /api/v1/agency/clients/:clientId
 */
exports.deleteClient = catchAsync(async (req, res, next) => {
  const { clientId } = req.params;
  const { id: agencyId } = req.user;

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return next(new AppError("Invalid client ID format", 400));
  }

  // 1. Validate client belongs to agency
  const client = await User.findOne({
    _id: clientId,
    agencyId: agencyId,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Client not found or not authorized", 404));
  }

  // 2. Check for active subscription
  const activeSubscription = await Subscription.findOne({
    client_id: clientId,
    status: { $in: ["active", "trialing", "past_due"] },
  });

  if (activeSubscription) {
    return next(
      new AppError(
        "Cannot delete client with active subscription. Please cancel their subscription first.",
        400
      )
    );
  }

  // 3. Import required models for cleanup
  const Agent = require("../models/agent");
  const Tool = require("../models/tool");
  const KnowledgeBase = require("../models/knowledgeBase");
  const PhoneNumber = require("../models/phoneNumber");
  const File = require("../models/file");
  const ClientUsage = require("../models/ClientUsage");

  // 4. Hard delete client and all associated data
  try {
    await Promise.all([
      // Delete client user
      User.findByIdAndDelete(clientId),
      // Delete client's agents
      Agent.deleteMany({ createdBy: clientId }),
      // Delete client's functions/tools
      Tool.deleteMany({ createdBy: clientId }),
      // Delete client's knowledge bases
      KnowledgeBase.deleteMany({ createdBy: clientId }),
      // Delete client's phone numbers
      PhoneNumber.deleteMany({ purchasedBy: clientId }),
      // Delete client's files
      File.deleteMany({ uploadedBy: clientId }),
      // Delete client's usage records
      ClientUsage.deleteMany({ client_id: clientId }),
      // Delete any canceled subscriptions
      Subscription.deleteMany({ client_id: clientId }),
    ]);

    console.log(
      `Client ${clientId} and all associated data deleted successfully`
    );

    return successResponse(res, null, "Client deleted successfully");
  } catch (error) {
    console.error("Error deleting client:", error);
    return next(new AppError("Failed to delete client", 500));
  }
});
