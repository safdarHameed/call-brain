const User = require("../models/user");
const TwilioPhoneNumberService = require("../services/twillio/twillioPhoneService");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");
const bcrypt = require("bcryptjs");

/**
 * Get client settings
 */
exports.getSettings = catchAsync(async (req, res, next) => {
  const client = await User.findById(req.user.id).populate(
    "agencyId",
    "email agencySettings.selectedProvider agencySettings.isConfigured"
  );

  if (!client) {
    return next(new AppError("Client not found", 404));
  }

  if (client.role !== "client") {
    return next(new AppError("Only clients can access these settings", 403));
  }

  return successResponse(
    res,
    {
      hasTwilioCredentials:
        !!client.clientSettings.twilioCredentials.accountSid,
      isConfigured: client.clientSettings.isConfigured,
      accountSid: client.clientSettings.twilioCredentials.accountSid
        ? client.clientSettings.twilioCredentials.accountSid.substring(0, 10) +
          "..."
        : null,
      agency: {
        email: client.agencyId?.email,
        selectedProvider: client.agentProvider, // Use client's own provider setting
        isConfigured: client.agencyId?.agencySettings?.isConfigured,
      },
      // Calendar settings (new)
      calendarId: client.calendarId || null,
      bookingTag: client.bookingTag || null,
    },
    "Client settings retrieved successfully"
  );
});

/**
 * Update client Twilio settings
 */
exports.updateSettings = catchAsync(async (req, res, next) => {
  const { twilioCredentials } = req.body;

  // Validate required fields
  if (!twilioCredentials) {
    return next(new AppError("Twilio credentials are required", 400));
  }

  const { accountSid, authToken } = twilioCredentials;

  if (!accountSid || !authToken) {
    return next(
      new AppError("Both Twilio Account SID and Auth Token are required", 400)
    );
  }

  // Validate Twilio credentials by making a test API call
  try {
    const twilioService = new TwilioPhoneNumberService(accountSid, authToken);
    const validation = await twilioService.listOwnedPhoneNumbers();

    if (!validation.success) {
      return next(
        new AppError(
          "Invalid Twilio credentials. Please check your Account SID and Auth Token",
          400
        )
      );
    }
  } catch (error) {
    return next(new AppError("Failed to validate Twilio credentials", 400));
  }

  const client = await User.findById(req.user.id);

  if (!client) {
    return next(new AppError("Client not found", 404));
  }

  if (client.role !== "client") {
    return next(new AppError("Only clients can update these settings", 403));
  }

  // Update client settings
  client.clientSettings.twilioCredentials = {
    accountSid,
    authToken,
  };
  client.clientSettings.isConfigured = true;

  await client.save();

  return successResponse(
    res,
    {
      hasTwilioCredentials: true,
      isConfigured: true,
      accountSid: accountSid.substring(0, 10) + "...", // Partial display for security
    },
    "Twilio settings updated successfully"
  );
});

/**
 * Update client calendar and booking tag settings
 */
exports.updateCalendarSettings = catchAsync(async (req, res, next) => {
  const { calendarId, bookingTag } = req.body;

  const client = await User.findById(req.user.id);
  if (!client) {
    return next(new AppError("Client not found", 404));
  }
  if (client.role !== "client") {
    return next(new AppError("Only clients can update these settings", 403));
  }

  if (calendarId) client.calendarId = calendarId;
  if (typeof bookingTag !== "undefined") client.bookingTag = bookingTag;

  await client.save();

  return successResponse(
    res,
    {
      calendarId: client.calendarId || null,
      bookingTag: client.bookingTag || null,
    },
    "Calendar settings updated successfully"
  );
});

/**
 * Get agency information for client
 */
exports.getAgencyInfo = catchAsync(async (req, res, next) => {
  const client = await User.findById(req.user.id).populate(
    "agencyId",
    "email agencySettings.selectedProvider agencySettings.isConfigured agencySettings.elevenLabsEnabled"
  );

  if (!client) {
    return next(new AppError("Client not found", 404));
  }

  if (!client.agencyId) {
    return next(new AppError("Client is not linked to any agency", 400));
  }

  return successResponse(
    res,
    {
      agency: {
        id: client.agencyId._id,
        email: client.agencyId.email,
        selectedProvider: client.agencyId.agencySettings.selectedProvider,
        isConfigured: client.agencyId.agencySettings.isConfigured,
        canUseAI: client.agencyId.agencySettings.isConfigured,
        elevenLabsEnabled:
          client.agencyId.agencySettings.elevenLabsEnabled || false,
      },
    },
    "Agency information retrieved successfully"
  );
});

/**
 * Test Twilio credentials
 */
exports.testTwilioCredentials = catchAsync(async (req, res, next) => {
  const { accountSid, authToken } = req.body;

  if (!accountSid || !authToken) {
    return next(
      new AppError("Both Twilio Account SID and Auth Token are required", 400)
    );
  }

  try {
    const twilioService = new TwilioPhoneNumberService(accountSid, authToken);
    const result = await twilioService.listOwnedPhoneNumbers();

    if (result.success) {
      return successResponse(
        res,
        {
          valid: true,
          phoneNumberCount: result.data.length,
        },
        "Twilio credentials are valid"
      );
    } else {
      return successResponse(
        res,
        {
          valid: false,
          error: result.error,
        },
        "Twilio credentials are invalid"
      );
    }
  } catch (error) {
    return next(new AppError("Failed to test Twilio credentials", 500));
  }
});

/**
 * Remove Twilio credentials
 */
exports.removeTwilioCredentials = catchAsync(async (req, res, next) => {
  const client = await User.findById(req.user.id);

  if (!client) {
    return next(new AppError("Client not found", 404));
  }

  if (client.role !== "client") {
    return next(
      new AppError("Only clients can remove Twilio credentials", 403)
    );
  }

  // Check if client has Twilio credentials to remove
  if (!client.clientSettings.twilioCredentials.accountSid) {
    return next(new AppError("No Twilio credentials found to remove", 400));
  }

  // Clear Twilio credentials
  client.clientSettings.twilioCredentials = {
    accountSid: null,
    authToken: null,
  };
  client.clientSettings.isConfigured = false;

  await client.save();

  return successResponse(
    res,
    {
      hasTwilioCredentials: false,
      isConfigured: false,
      message: "Twilio connection removed successfully",
    },
    "Twilio credentials removed successfully"
  );
});

/**
 * Change client password (Agency only)
 * Allows agencies to change their clients' passwords
 */
exports.changeClientPassword = catchAsync(async (req, res, next) => {
  const { clientId, newPassword } = req.body;
  const { id: agencyId } = req.user;

  // Validate required fields
  if (!clientId || !newPassword) {
    return next(new AppError("Client ID and new password are required", 400));
  }

  // Validate password strength
  if (newPassword.length < 8) {
    return next(
      new AppError("Password must be at least 8 characters long", 400)
    );
  }

  // Find the client and verify they belong to this agency
  const client = await User.findOne({
    _id: clientId,
    role: "client",
    agencyId: agencyId,
  });

  if (!client) {
    return next(
      new AppError("Client not found or not associated with your agency", 404)
    );
  }

  // Update the client's password and increment JWT version (let pre-save middleware handle hashing)
  client.passwordHash = newPassword; // Pass plain password - middleware will hash it
  client.jwtVersion += 1;
  client.passwordChangedAt = new Date();
  await client.save();

  return successResponse(
    res,
    {
      clientId: client._id,
      clientEmail: client.email,
      message: "Client password updated successfully",
    },
    "Client password changed successfully"
  );
});
