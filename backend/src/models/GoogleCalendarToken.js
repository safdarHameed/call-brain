const mongoose = require("mongoose");

const googleCalendarTokenSchema = new mongoose.Schema(
  {
    // Reference to User (client)
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Google account email
    email: {
      type: String,
      required: true,
    },
    // OAuth tokens
    access_token: {
      type: String,
      required: true,
    },
    refresh_token: {
      type: String,
      required: true,
    },
    // Token expiration
    expires_at: {
      type: Date,
      required: true,
    },
    // OAuth scopes granted
    scope: {
      type: String,
    },
    // Token type (usually "Bearer")
    token_type: {
      type: String,
      default: "Bearer",
    },
    // Selected calendar ID for booking
    selectedCalendarId: {
      type: String,
      default: "primary", // "primary" is the user's main calendar
    },
    // Connection status
    isActive: {
      type: Boolean,
      default: true,
    },
    // Flag if token needs re-authorization
    needsReauth: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure one token per client
googleCalendarTokenSchema.index({ clientId: 1 }, { unique: true });

// Method to check if token is expired
googleCalendarTokenSchema.methods.isExpired = function () {
  return new Date() >= this.expires_at;
};

// Method to check if token will expire soon (within 5 minutes)
googleCalendarTokenSchema.methods.willExpireSoon = function () {
  const fiveMinutesFromNow = new Date(Date.now() + 5 * 60 * 1000);
  return fiveMinutesFromNow >= this.expires_at;
};

const GoogleCalendarToken = mongoose.model(
  "GoogleCalendarToken",
  googleCalendarTokenSchema
);

module.exports = GoogleCalendarToken;





