/**
 * Webhook Service
 * Handles sending webhook notifications to external URLs
 */

const axios = require("axios");
const crypto = require("crypto");
const User = require("../models/user");

/**
 * Send webhook notification
 * @param {string} url - Webhook URL
 * @param {Object} payload - Data to send
 * @param {string} secret - Optional secret for signing the payload
 * @param {number} timeout - Request timeout in milliseconds (default: 10000)
 * @returns {Promise<{success: boolean, statusCode?: number, error?: string}>}
 */
async function sendWebhook(url, payload, secret = null, timeout = 10000) {
  try {
    // Validate URL
    if (!url || typeof url !== "string") {
      return {
        success: false,
        error: "Invalid webhook URL",
      };
    }

    // Validate URL format
    try {
      new URL(url);
    } catch (e) {
      return {
        success: false,
        error: "Invalid webhook URL format",
      };
    }

    // Prepare headers
    const headers = {
      "Content-Type": "application/json",
      "User-Agent": "CallBrain/1.0",
    };

    // Add signature if secret is provided
    let body = payload;
    if (secret) {
      const signature = generateSignature(JSON.stringify(payload), secret);
      headers["X-Webhook-Signature"] = signature;
    }

    // Send webhook
    const response = await axios.post(url, body, {
      headers,
      timeout,
      validateStatus: () => true, // Don't throw on any status code
    });

    // Check if request was successful (2xx status codes)
    if (response.status >= 200 && response.status < 300) {
      return {
        success: true,
        statusCode: response.status,
        data: response.data,
      };
    } else {
      return {
        success: false,
        statusCode: response.status,
        error: `Webhook returned status ${response.status}`,
        data: response.data,
      };
    }
  } catch (error) {
    // Handle different types of errors
    if (error.code === "ECONNREFUSED" || error.code === "ENOTFOUND") {
      return {
        success: false,
        error: "Could not connect to webhook URL",
      };
    } else if (error.code === "ETIMEDOUT" || error.message.includes("timeout")) {
      return {
        success: false,
        error: "Webhook request timed out",
      };
    } else {
      return {
        success: false,
        error: error.message || "Unknown error occurred",
      };
    }
  }
}

/**
 * Generate HMAC signature for webhook payload
 * @param {string} payload - JSON stringified payload
 * @param {string} secret - Secret key
 * @returns {string} - Base64 encoded signature
 */
function generateSignature(payload, secret) {
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(payload);
  return hmac.digest("base64");
}

/**
 * Verify webhook signature
 * @param {string} payload - JSON stringified payload
 * @param {string} signature - Received signature
 * @param {string} secret - Secret key
 * @returns {boolean} - True if signature is valid
 */
function verifySignature(payload, signature, secret) {
  const expectedSignature = generateSignature(payload, secret);
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

/**
 * Trigger admin webhook for a specific event
 * @param {string} eventType - Event type (e.g., 'user.signup', 'user.verified', 'subscription.created')
 * @param {Object} userData - User data
 * @param {Object} extraData - Additional data to merge into payload
 * @returns {Promise<void>} - fire-and-forget
 */
async function triggerAdminWebhook(eventType, userData, extraData = {}) {
  try {
    // Find admin with webhook enabled
    // Note: This picks the first admin it finds. 
    // Ideally should handle multiple admins or simpler system settings.
    const admin = await User.findOne({
      role: "admin",
      "adminSettings.webhookSettings.enabled": true,
      "adminSettings.webhookSettings.url": { $exists: true, $ne: null },
    }).select("+adminSettings.webhookSettings.secret");

    if (!admin || !admin.adminSettings?.webhookSettings?.url) {
      return;
    }

    const webhookSettings = admin.adminSettings.webhookSettings;

    // Construct payload
    const payload = {
      event: eventType,
      timestamp: new Date().toISOString(),
      data: {
        userId: userData.id || userData._id?.toString(),
        email: userData.email,
        role: userData.role,
        firstName: userData.firstName || null,
        lastName: userData.lastName || null,
        phoneNumber: userData.phoneNumber || null,
        companyName: userData.companyName || userData.agencySettings?.branding?.companyName || null,
        country: userData.country || null,
        customDomain: userData.customDomain || null,
        createdAt: userData.createdAt || new Date().toISOString(),
        emailVerified: userData.emailVerified,
        ...extraData
      },
    };

    // Send webhook
    const result = await sendWebhook(
      webhookSettings.url,
      payload,
      webhookSettings.secret || null
    );

    // Update admin stats (fire-and-forget DB update)
    await User.findByIdAndUpdate(admin._id, {
      $set: {
        "adminSettings.webhookSettings.lastTriggeredAt": new Date(),
        "adminSettings.webhookSettings.lastTriggeredStatus": result.success
          ? "success"
          : "failed",
        "adminSettings.webhookSettings.lastTriggeredError": result.success
          ? null
          : result.error || "Unknown error",
      },
    }).catch((err) =>
      console.error("Failed to update webhook stats:", err.message)
    );

    if (!result.success) {
      console.warn(`Webhook ${eventType} failed:`, result.error);
    }
  } catch (error) {
    console.error(`Error in triggerAdminWebhook (${eventType}):`, error.message);
  }
}

module.exports = {
  sendWebhook,
  sendWebhook,
  triggerAdminWebhook,
  generateSignature,
  verifySignature,
};

