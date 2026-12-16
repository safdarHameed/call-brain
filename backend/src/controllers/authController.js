const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/user");
const TeamMember = require("../models/TeamMember");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");
const { sanitizeEmail, sanitizePassword } = require("../utils/sanitizer");
const {
  platformEmailService,
  getAdminEmailService,
} = require("../config/emailConfig");
const { triggerAdminWebhook } = require("../services/webhookService");

const PUBLIC_ROLES = ["agency"];

// Public registration for agency/whitelabel
exports.register = catchAsync(async (req, res, next) => {
  const {
    email,
    password,
    role,
    firstName,
    lastName,
    companyName,
    country,
    voiceAIStage,
    phoneNumber,
  } = req.body;

  // Validate required fields
  if (!email || !password || !role) {
    return next(new AppError("Email, password, and role are required", 400));
  }

  // Enforce phone number for agency registration
  if (!phoneNumber) {
    return next(new AppError("Phone number is required", 400));
  }

  // Only allow public registration for agency/whitelabel
  if (!PUBLIC_ROLES.includes(role)) {
    return next(new AppError("Registration not allowed for this role", 403));
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return next(new AppError("Email already registered", 409));
  }

  // Password is hashed by the User model's pre-save middleware

  // Auto-assign platform domain for agencies
  let customDomain = undefined;
  if (role === "agency") {
    // Use email prefix as subdomain, sanitized
    const emailPrefix = email
      .split("@")[0]
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

    // Use BASE_DOMAIN for agency subdomains (e.g., demo.callbrain.io)
    // BASE_DOMAIN should be the root domain like "callbrain.io"
    const baseDomain = process.env.BASE_DOMAIN || "callbrain.io";
    const platformDomain = process.env.NODE_ENV === "production" 
      ? baseDomain 
      : "localhost";

    customDomain = `${emailPrefix}.${platformDomain}`;

    // Check for collisions and make unique if needed
    let suffix = 1;
    let domainCandidate = customDomain;
    while (await User.findOne({ customDomain: domainCandidate })) {
      domainCandidate = `${emailPrefix}${suffix}.${platformDomain}`;
      suffix++;
    }
    customDomain = domainCandidate;
  }

  // Generate verification token
  const verificationToken = crypto.randomBytes(32).toString("hex");

  const user = await User.create({
    email,
    passwordHash: password, // Pass plain password - middleware will hash it
    role,
    firstName: firstName || null,
    lastName: lastName || null,
    country: country || null,
    voiceAIStage: voiceAIStage || null,
    phoneNumber: phoneNumber || null,
    isActive: true,
    emailVerified: false, // Set to true to skip verification
    emailVerificationToken: verificationToken, // No verification token needed
    ...(customDomain
      ? {
          customDomain,
          activeDomainType: "platform", // Default to platform domain
        }
      : {}),
    // Store company name in branding settings if provided
    ...(companyName && role === "agency"
      ? {
          agencySettings: {
            branding: {
              companyName: companyName,
            },
          },
        }
      : {}),
  });


  // Send verification email
  try {
    const verificationLink = `${process.env.FRONTEND_URL}/verify-email/${verificationToken}`;
    const displayName = firstName || user.email.split("@")[0];

    // Try to use admin email service if configured, otherwise use platform email service
    const adminEmailService = await getAdminEmailService();
    const emailService = adminEmailService || platformEmailService;

    if (!emailService) {
      console.error("No email service configured");
      // Don't fail registration if email fails, just log it
    } else {
      await emailService.sendEmailVerification({
        toEmail: user.email,
        toName: displayName,
        verificationLink,
        fromEmail: emailService.config.fromEmail,
        fromName: emailService.config.fromName,
      });

      // Update lastVerificationEmailSent timestamp
      user.lastVerificationEmailSent = new Date();
      await user.save();
    }
  } catch (emailError) {
    console.error("Failed to send verification email:", emailError);
    // Don't fail registration if email fails, just log it
  }

  // Send webhook notification if enabled (async)
  triggerAdminWebhook("user.signup", user).catch((err) =>
    console.error("Failed to trigger signup webhook:", err.message)
  );

  return successResponse(
    res,
    {
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        customDomain: user.customDomain,
        emailVerified: false,
      },
    },
    "User registered successfully. You can now log in.",
    201
  );
});

// Agency creates a client (protected, agency only)
exports.registerClient = catchAsync(async (req, res, next) => {
  const { email, password, locationId, phoneNumber } = req.body;
  const agencyUser = req.user;

  if (agencyUser.role !== "agency") {
    return next(new AppError("Only agencies can create clients", 403));
  }

  // Validate required fields
  if (!email || !password || !locationId) {
    return next(
      new AppError("Email, password, and locationId are required", 400)
    );
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return next(new AppError("Email already registered", 409));
  }

  // Check if locationId is already assigned to another client in the same agency
  const existingClientWithLocationId = await User.findOne({
    agencyId: agencyUser._id,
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

  // Don't hash here - let the pre-save middleware handle it
  // const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({
    email,
    passwordHash: password, // Pass plain password - middleware will hash it
    role: "client",
    agencyId: agencyUser._id,
    locationId: locationId.trim(),
    phoneNumber: phoneNumber || null,
    isActive: true,
    emailVerified: true, // Skip email verification for clients too
  });

  // Send webhook notification if enabled (async)
  triggerAdminWebhook("user.signup", user).catch((err) =>
    console.error("Failed to trigger client signup webhook:", err.message)
  );

  return successResponse(
    res,
    {
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        locationId: user.locationId,
      },
    },
    "Client created successfully",
    201
  );
});

exports.login = async (req, res, next) => {
  const { email, password } = req.body;
  const { domainContext } = req;

  if (!email || !password) {
    return next(new AppError("Email and password are required", 400));
  }

  // First, try to find a regular user
  const user = await User.findOne({
    email: email,
    isActive: true,
  });

  // If no user found, check if it's a team member
  if (!user) {
    // Try to find a team member with this email
    const teamMember = await TeamMember.findOne({
      email: email.toLowerCase(),
      isActive: true,
    }).select("+password");

    if (!teamMember) {
      return next(new AppError("Invalid credentials", 401));
    }

    // Verify team member password
    const isPasswordValid = await teamMember.comparePassword(password);
    if (!isPasswordValid) {
      return next(new AppError("Invalid credentials", 401));
    }

    // Get the owner (agency or client)
    const owner = await User.findById(teamMember.owner);
    if (!owner || !owner.isActive) {
      return next(new AppError("Owner account not found or inactive", 401));
    }

    // Update last login
    teamMember.lastLogin = new Date();
    await teamMember.save({ validateBeforeSave: false });

    // Generate JWT token for team member
    const token = jwt.sign(
      {
        id: teamMember._id,
        type: "team_member",
        ownerId: owner._id,
        ownerType: teamMember.ownerType,
        accessLevel: teamMember.accessLevel,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );

    // Return team member response
    return res.status(200).json({
      success: true,
      token,
      user: {
        id: teamMember._id,
        email: teamMember.email,
        name: teamMember.name,
        role: teamMember.ownerType, // 'agency' or 'client' - inherit from owner
        isTeamMember: true,
        accessLevel: teamMember.accessLevel,
        ownerId: owner._id,
        agencyId:
          teamMember.ownerType === "client" ? owner.agencyId : owner._id,
      },
    });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);

  if (!valid) {
    return next(new AppError("Invalid credentials", 401));
  }

  // Apply domain-based access restrictions
  if (domainContext.isPlatformDomain) {
    // Platform domain: Only admin and agency users allowed
    if (!["admin", "agency"].includes(user.role)) {
      return next(
        new AppError(
          "Only admin and agency users can login on platform domain",
          403
        )
      );
    }
  } else {
    // Agency domain: Only the specific agency and their clients allowed
    if (!["agency", "client"].includes(user.role)) {
      return next(new AppError("Access denied on this domain", 403));
    }

    // For agency users, ensure they own this domain
    if (user.role === "agency") {
      const requestDomain = domainContext.agencyDomain;
      const userCustomDomain = user.customDomain;
      const userConnectedDomain = user.connectedDomain;

      // Allow login if either customDomain OR connectedDomain matches the requested domain
      if (
        userCustomDomain !== requestDomain &&
        userConnectedDomain !== requestDomain
      ) {
        return next(new AppError("Access denied on this domain", 403));
      }
    }

    // For clients, ensure they belong to the agency that owns this domain
    if (user.role === "client" && user.agencyId) {
      if (user.agencyId.toString() !== domainContext.agency._id.toString()) {
        return next(new AppError("Access denied on this domain", 403));
      }
    }
  }

  // Check if email is verified (for agencies only) - COMMENTED OUT
  if (user.role === "agency" && !user.emailVerified) {
    return next(
      new AppError(
        "Please verify your email address before logging in. Check your email for verification link.",
        403
      )
    );
  }

  const token = jwt.sign(
    {
      id: user._id,
      role: user.role,
      jwtVersion: user.jwtVersion || 0,
      passwordChangedAt: user.passwordChangedAt
        ? user.passwordChangedAt.getTime()
        : null,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN,
    }
  );

  res.status(200).json({
    success: true,
    token,
    user: {
      id: user._id,
      email: user.email,
      role: user.role,
      agencyId: user.agencyId,
      isTeamMember: false,
    },
  });
};

// Get current user information (requires valid token)
exports.verifyToken = async (req, res, next) => {
  try {
    // Token verification is already done by authMiddleware
    // Just return the user information
    const user = req.user;

    // Check if this is a team member
    if (req.isTeamMember && req.teamMember) {
      return res.status(200).json({
        success: true,
        message: "Token is valid",
        user: {
          id: req.teamMember.id,
          email: req.teamMember.email,
          name: req.teamMember.name,
          role: user.role, // Inherit role from owner (agency or client)
          agencyId: user.role === "client" ? user.agencyId : user._id,
          isActive: true,
          emailVerified: true,
          isTeamMember: true,
          accessLevel: req.teamMember.accessLevel,
          ownerId: user._id,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
        tokenInfo: {
          isValid: true,
          expiresIn: process.env.JWT_EXPIRES_IN,
        },
      });
    }

    // Regular user
    res.status(200).json({
      success: true,
      message: "Token is valid",
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        agencyId: user.agencyId,
        isActive: user.isActive,
        emailVerified: user.emailVerified,
        isTeamMember: false,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      tokenInfo: {
        isValid: true,
        expiresIn: process.env.JWT_EXPIRES_IN,
      },
    });
  } catch (error) {
    return next(new AppError("Token verification failed", 401));
  }
};

// Change password for authenticated user
exports.changePassword = catchAsync(async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;
  const user = req.user;

  // Validate input
  if (!currentPassword || !newPassword) {
    return next(
      new AppError("Current password and new password are required", 400)
    );
  }

  // Validate new password strength (reuse existing validation)
  const sanitizedNewPassword = sanitizePassword(newPassword);
  if (!sanitizedNewPassword) {
    return next(
      new AppError("New password does not meet security requirements", 400)
    );
  }

  // Verify current password
  const isCurrentPasswordValid = await bcrypt.compare(
    currentPassword,
    user.passwordHash
  );
  if (!isCurrentPasswordValid) {
    return next(new AppError("Current password is incorrect", 401));
  }

  // Update user password and increment JWT version for security (let pre-save middleware handle hashing)
  user.passwordHash = newPassword; // Pass plain password - middleware will hash it
  user.jwtVersion = (user.jwtVersion || 0) + 1;
  user.passwordChangedAt = new Date();
  await user.save();

  return successResponse(
    res,
    { userId: user._id },
    "Password changed successfully. You will be logged out from all devices."
  );
});

// Verify email address
exports.verifyEmail = catchAsync(async (req, res, next) => {
  const { token } = req.params;

  if (!token) {
    return next(new AppError("Verification token is required", 400));
  }

  // Find user with this verification token
  const user = await User.findOne({ emailVerificationToken: token });

  if (!user) {
    return next(new AppError("Invalid or expired verification token", 400));
  }

  // Check if token is expired (24 hours)
  const tokenAge = Date.now() - user.updatedAt.getTime();
  const tokenExpiry = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

  if (tokenAge > tokenExpiry) {
    // Remove expired token
    user.verificationToken = null;
    await user.save();

    return next(
      new AppError(
        "Verification token has expired. Please request a new one.",
        400
      )
    );
  }

  // Verify the email
  user.emailVerified = true;
  user.emailVerificationToken = null; // Clear the token after use
  await user.save();

  // Send webhook notification for verification (async)
  triggerAdminWebhook("user.verified", user).catch((err) =>
    console.error("Failed to trigger verification webhook:", err.message)
  );

  return successResponse(
    res,
    {
      userId: user._id,
      email: user.email,
      emailVerified: true,
    },
    "Email verified successfully!"
  );
});

// Resend verification email
exports.resendVerification = catchAsync(async (req, res, next) => {
  const { email } = req.body;

  if (!email) {
    return next(new AppError("Email address is required", 400));
  }

  // Find user by email
  const user = await User.findOne({ email });

  if (!user) {
    return next(new AppError("User not found", 404));
  }

  if (user.emailVerified) {
    return next(new AppError("Email is already verified", 400));
  }

  // Check if verification email was sent recently (within 2 minutes)
  if (user.lastVerificationEmailSent) {
    const timeSinceLastEmail =
      Date.now() - user.lastVerificationEmailSent.getTime();
    const twoMinutes = 2 * 60 * 1000; // 2 minutes in milliseconds

    if (timeSinceLastEmail < twoMinutes) {
      const remainingSeconds = Math.ceil(
        (twoMinutes - timeSinceLastEmail) / 1000
      );
      return next(
        new AppError(
          `Please wait ${remainingSeconds} seconds before requesting another verification email.`,
          429
        )
      );
    }
  }

  // Generate new verification token
  const verificationToken = crypto.randomBytes(32).toString("hex");
  user.emailVerificationToken = verificationToken;
  user.lastVerificationEmailSent = new Date();
  await user.save();

  // Send new verification email
  try {
    const verificationLink = `${
      process.env.FRONTEND_URL || "http://localhost:3000"
    }/verify-email/${verificationToken}`;

    // Try to use admin email service if configured, otherwise use platform email service
    const adminEmailService = await getAdminEmailService();
    const emailService = adminEmailService || platformEmailService;

    if (!emailService) {
      return next(new AppError("Email service not configured", 500));
    }

    await emailService.sendEmailVerification({
      toEmail: user.email,
      toName: user.email.split("@")[0],
      verificationLink,
      fromEmail: emailService.config.fromEmail,
      fromName: emailService.config.fromName,
    });
  } catch (emailError) {
    console.error("Failed to send verification email:", emailError);
    return next(new AppError("Failed to send verification email", 500));
  }

  return successResponse(
    res,
    { email: user.email },
    "Verification email sent successfully"
  );
});

// Request password reset (agency only)
exports.forgotPassword = catchAsync(async (req, res, next) => {
  const { email } = req.body;

  // Find user by email
  const user = await User.findOne({ email });

  if (!user) {
    // For security, use the same message even if user doesn't exist
    return next(
      new AppError(
        "If an account exists with this email, a password reset link will be sent.",
        404
      )
    );
  }

  // Allow password reset for agency and admin users
  if (user.role !== "agency" && user.role !== "admin") {
    return next(
      new AppError(
        "Password reset is only available for agency and admin accounts.",
        403
      )
    );
  }

  // Generate reset token
  const resetToken = crypto.randomBytes(32).toString("hex");
  user.passwordResetToken = resetToken;
  user.passwordResetExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  await user.save();

  // Send password reset email
  try {
    const resetLink = `${
      process.env.FRONTEND_URL || "http://localhost:3000"
    }/reset-password/${resetToken}`;

    // Try to use admin email service if configured, otherwise use platform email service
    const adminEmailService = await getAdminEmailService();
    const emailService = adminEmailService || platformEmailService;

    if (!emailService) {
      // If email fails, clear the reset token
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save();
      return next(new AppError("Email service not configured", 500));
    }

    await emailService.sendPasswordReset({
      toEmail: user.email,
      toName: user.email.split("@")[0],
      resetLink,
      fromEmail: emailService.config.fromEmail,
      fromName: emailService.config.fromName,
    });

    return successResponse(
      res,
      { email: user.email },
      "Password reset instructions sent to your email"
    );
  } catch (error) {
    // If email fails, clear the reset token
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    return next(new AppError("Error sending password reset email", 500));
  }
});

// Reset password with token
exports.resetPassword = catchAsync(async (req, res, next) => {
  const { token } = req.params;
  const { password } = req.body;

  if (!token || !password) {
    return next(new AppError("Token and new password are required", 400));
  }

  // Find user with this reset token
  const user = await User.findOne({
    passwordResetToken: token,
    passwordResetExpires: { $gt: Date.now() },
  });

  if (!user) {
    return next(new AppError("Invalid or expired reset token", 400));
  }

  // Double check that only agency and admin users can reset password
  if (user.role !== "agency" && user.role !== "admin") {
    return next(
      new AppError(
        "Password reset is only available for agency and admin accounts",
        403
      )
    );
  }

  // Update password and clear reset token (let pre-save middleware handle hashing)
  user.passwordHash = password; // Pass plain password - middleware will hash it
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.jwtVersion = (user.jwtVersion || 0) + 1; // Invalidate existing sessions
  user.passwordChangedAt = new Date();

  // If email was not verified, verify it now (password reset proves email ownership)
  if (!user.emailVerified) {
    user.emailVerified = true;
    user.emailVerificationToken = null; // Clear any pending verification token
  }

  await user.save();

  return successResponse(
    res,
    { email: user.email },
    "Password reset successful. You can now log in with your new password."
  );
});
