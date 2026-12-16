const mongoose = require("mongoose");

const phoneNumberSchema = new mongoose.Schema(
  {
    phoneNumber: {
      type: String,
      required: true,
      unique: true,
    },
    phoneNumberSid: {
      type: String,
      required: true,
      unique: true,
    },
    provider: {
      type: String,
      enum: ["twilio"], // Telephony provider (currently only Twilio supported)
      required: true,
      default: "twilio",
    },
    aiProvider: {
      type: String,
      enum: ["vapi", "retell"], // AI provider the number is registered with
      required: true,
    },
    countryCode: {
      type: String,
      required: true,
    },
    capabilities: {
      voice: { type: Boolean, default: false },
      sms: { type: Boolean, default: false },
      mms: { type: Boolean, default: false },
    },
    isAssigned: {
      type: Boolean,
      default: false,
    },
    assignedTo: {
      agentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Agent",
      },
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    },
    // Separate inbound/outbound agent assignments (for Retell)
    inboundAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Agent",
      default: null,
    },
    outboundAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Agent",
      default: null,
    },
    vapiPhoneNumberId: {
      type: String, // Vapi phone number ID when registered with Vapi
      default: null,
    },
    retellPhoneNumberId: {
      type: String, // Retell phone number ID when registered with Retell
      default: null,
    },
    monthlyFee: {
      type: String,
    },
    purchasedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Unassignment tracking fields
    unassignedAt: {
      type: Date,
      default: null,
    },
    unassignedReason: {
      type: String,
      enum: [
        "manual",
        "usage_limit_exceeded",
        "agent_deleted",
        "plan_downgrade",
      ],
      default: null,
    },
    // Previous assignment tracking (for reassignment)
    previouslyAssignedTo: {
      agentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Agent",
        default: null,
      },
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },
    // Assignment tracking fields
    assignedAt: {
      type: Date,
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // Country restrictions (Retell only)
    inboundAllowedCountries: {
      type: [String], // Array of ISO 3166-1 alpha-2 country codes (e.g., ["US", "CA", "GB"])
      default: null, // null means all countries allowed
    },
    outboundAllowedCountries: {
      type: [String], // Array of ISO 3166-1 alpha-2 country codes
      default: null, // null means all countries allowed
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("PhoneNumber", phoneNumberSchema);
