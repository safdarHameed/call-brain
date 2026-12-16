/**
 * Admin Webhook Settings Controller
 * Handles webhook configuration for user signup notifications
 */

const User = require("../models/user");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");
const { sendWebhook } = require("../services/webhookService");

/**
 * Get webhook settings for admin
 * GET /api/v1/admin/webhook-settings
 */
exports.getWebhookSettings = catchAsync(async (req, res, next) => {
  const adminId = req.user?.id;

  if (!adminId) {
    return next(new AppError("Authentication required", 401));
  }

  const admin = await User.findById(adminId);

  if (!admin || admin.role !== "admin") {
    return next(new AppError("Admin not found", 404));
  }

  const webhookSettings = admin.adminSettings?.webhookSettings || {};

  // Return settings without sensitive data (security)
  const safeSettings = {
    enabled: webhookSettings.enabled || false,
    url: webhookSettings.url || null,
    hasSecret: !!webhookSettings.secret,
    lastTriggeredAt: webhookSettings.lastTriggeredAt || null,
    lastTriggeredStatus: webhookSettings.lastTriggeredStatus || null,
    lastTriggeredError: webhookSettings.lastTriggeredError || null,
  };

  return successResponse(
    res,
    safeSettings,
    "Webhook settings retrieved successfully"
  );
});

/**
 * Update webhook settings for admin
 * PUT /api/v1/admin/webhook-settings
 */
exports.updateWebhookSettings = catchAsync(async (req, res, next) => {
  const adminId = req.user?.id;

  if (!adminId) {
    return next(new AppError("Authentication required", 401));
  }

  const admin = await User.findById(adminId).select(
    "+adminSettings.webhookSettings.secret"
  );

  if (!admin || admin.role !== "admin") {
    return next(new AppError("Admin not found", 404));
  }

  const { enabled, url, secret } = req.body;

  // Validate URL if enabled
  if (enabled) {
    if (!url || typeof url !== "string" || !url.trim()) {
      return next(new AppError("Webhook URL is required when enabled", 400));
    }

    // Validate URL format
    try {
      new URL(url.trim());
    } catch (e) {
      return next(new AppError("Invalid webhook URL format", 400));
    }

    // Only allow HTTPS URLs in production
    if (process.env.NODE_ENV === "production") {
      const urlObj = new URL(url.trim());
      if (urlObj.protocol !== "https:") {
        return next(
          new AppError(
            "Webhook URL must use HTTPS in production environment",
            400
          )
        );
      }
    }
  }

  // Build update object
  const updateFields = {};

  if (enabled !== undefined) {
    updateFields["adminSettings.webhookSettings.enabled"] = enabled;
  }

  if (url !== undefined) {
    updateFields["adminSettings.webhookSettings.url"] = url
      ? url.trim()
      : null;
  }

  // Only update secret if provided (not empty string)
  if (secret !== undefined && secret !== null && secret.trim()) {
    updateFields["adminSettings.webhookSettings.secret"] = secret.trim();
  }

  // If disabling, clear URL
  if (enabled === false) {
    updateFields["adminSettings.webhookSettings.url"] = null;
  }

  // Update admin
  const updatedAdmin = await User.findByIdAndUpdate(
    adminId,
    { $set: updateFields },
    { new: true }
  );

  const webhookSettings = updatedAdmin.adminSettings?.webhookSettings || {};

  // Return updated settings (without secret)
  const safeSettings = {
    enabled: webhookSettings.enabled || false,
    url: webhookSettings.url || null,
    hasSecret: !!webhookSettings.secret,
    lastTriggeredAt: webhookSettings.lastTriggeredAt || null,
    lastTriggeredStatus: webhookSettings.lastTriggeredStatus || null,
    lastTriggeredError: webhookSettings.lastTriggeredError || null,
  };

  return successResponse(
    res,
    safeSettings,
    "Webhook settings updated successfully"
  );
});

/**
 * Test webhook by sending a test notification
 * POST /api/v1/admin/webhook-settings/test
 */
exports.testWebhook = catchAsync(async (req, res, next) => {
  const adminId = req.user?.id;

  if (!adminId) {
    return next(new AppError("Authentication required", 401));
  }

  const admin = await User.findById(adminId).select(
    "+adminSettings.webhookSettings.secret"
  );

  if (!admin || admin.role !== "admin") {
    return next(new AppError("Admin not found", 404));
  }

  const webhookSettings = admin.adminSettings?.webhookSettings;

  if (!webhookSettings?.enabled || !webhookSettings?.url) {
    return next(
      new AppError(
        "Webhook is not enabled or URL is not configured",
        400
      )
    );
  }

  // Get event type from request
  const eventType = req.body.eventType || "user.signup";

  // Create test user data
  const testUserData = {
    id: "test-user-id",
    email: "test@example.com",
    role: "agency",
    firstName: "Test",
    lastName: "User",
    phoneNumber: "+15551234567",
    companyName: "Test Company",
    country: "United States",
    customDomain: "test.example.com",
    createdAt: new Date(),
  };

  // Construct payload based on event type
  let payloadData = {
    userId: testUserData.id,
    email: testUserData.email,
    role: testUserData.role,
    firstName: testUserData.firstName,
    lastName: testUserData.lastName,
    companyName: testUserData.companyName,
    country: testUserData.country,
    customDomain: testUserData.customDomain,
    createdAt: testUserData.createdAt.toISOString(),
  };

  // Add specific fields based on event
  if (eventType === "user.verified") {
    payloadData.emailVerified = true;
  } else if (eventType === "user.signup") {
    payloadData.emailVerified = false;
  } else if (eventType.startsWith("subscription.") || eventType === "payment.failed") {
    payloadData.emailVerified = true; // Assume verified for subscription events
    
    // Add mock subscription data
    const mockSubId = "sub_" + Math.random().toString(36).substring(7);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    Object.assign(payloadData, {
      subscriptionId: mockSubId,
      status: eventType === "subscription.canceled" ? "canceled" : 
              eventType === "payment.failed" ? "past_due" : "active",
      planId: "price_mock_enterprise",
      planName: "Enterprise Plan",
      amount: 29900, // $299.00
      currency: "usd",
      currentPeriodEnd: eventType === "subscription.canceled" ? null : nextMonth.toISOString(),
      cancelAtPeriodEnd: false
    });

    if (eventType === "payment.failed") {
      payloadData.invoiceUrl = "https://stripe.com/invoice/inv_mock_123";
    }
  }

  const payload = {
    event: eventType,
    timestamp: new Date().toISOString(),
    data: payloadData,
  };

  // Send test webhook
  const result = await sendWebhook(
    webhookSettings.url,
    payload,
    webhookSettings.secret || null
  );

  // Update last triggered info
  await User.findByIdAndUpdate(adminId, {
    $set: {
      "adminSettings.webhookSettings.lastTriggeredAt": new Date(),
      "adminSettings.webhookSettings.lastTriggeredStatus": result.success
        ? "success"
        : "failed",
      "adminSettings.webhookSettings.lastTriggeredError": result.success
        ? null
        : result.error || "Unknown error",
    },
  });

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: result.error || "Webhook test failed",
      data: result,
    });
  }

  return successResponse(
    res,
    { ...result, testData: testUserData },
    "Test webhook sent successfully"
  );
});

