const mongoose = require("mongoose");

const callLogSchema = new mongoose.Schema(
  {
    // Call identification
    callId: {
      type: String,
      required: true,
      index: true,
    },
    assistantId: {
      type: String,
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ["vapi", "retell"],
      required: true,
      index: true,
    },

    // Phone numbers
    assistantPhoneNumber: {
      type: String,
      default: null,
    },
    customerPhoneNumber: {
      type: String,
      default: null,
    },

    // Call metadata
    callDirection: {
      type: String,
      enum: ["Inbound", "Outbound", "Web Call", "Phone Call", "Unknown"],
      default: "Unknown",
    },
    callType: {
      type: String, // Retell: "web_call", "inbound", "outbound", etc.
      default: null,
    },
    callStatus: {
      type: String, // "ended", "completed", "failed", etc.
      default: null,
    },
    endedReason: {
      type: String,
      default: null,
    },
    disconnectionReason: {
      type: String, // Retell's disconnection_reason
      default: null,
    },

    // Call evaluation
    successEvaluation: {
      type: String, // "true", "false", or "N/A"
      default: "N/A",
    },
    callSuccessful: {
      type: Boolean, // Retell's call_analysis.call_successful
      default: null,
    },

    // Timing
    startTime: {
      type: Date,
      required: true,
      index: true,
    },
    endTime: {
      type: Date,
      default: null,
    },
    duration: {
      type: Number, // Duration in seconds
      default: null,
    },
    durationMs: {
      type: Number, // Duration in milliseconds (for Retell)
      default: null,
    },

    // Cost
    cost: {
      type: Number, // Calculated cost in dollars
      default: null,
    },
    providerCost: {
      type: Number, // Provider's reported cost (e.g., Retell's combined_cost)
      default: null,
    },

    // Transcript
    transcript: {
      type: String,
      default: "",
    },
    messages: [
      {
        role: {
          type: String,
          enum: [
            "bot",
            "agent",
            "user",
            "system",
            "tool_call_invocation",
            "tool_call_result",
          ],
        },
        message: String,
        content: String, // Alternative field name
        time: Number, // Time in seconds from call start
      },
    ],

    // Recording URLs
    recording: {
      mono: String, // Mono recording URL
      stereo: String, // Stereo/multi-channel recording URL
      assistant: String, // Assistant channel URL (VAPI)
      customer: String, // Customer channel URL (VAPI)
    },

    // Analysis data (for Retell)
    callAnalysis: {
      callSummary: String,
      userSentiment: String,
      inVoicemail: Boolean,
      customAnalysisData: mongoose.Schema.Types.Mixed,
    },

    // Post-call analysis data (extracted variables)
    postCallAnalysisData: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    // User and agent references
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Agent",
      default: null,
    },

    // Full provider payload (for reference)
    providerData: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for efficient querying
callLogSchema.index({ createdBy: 1, startTime: -1 });
callLogSchema.index({ assistantId: 1, startTime: -1 });
callLogSchema.index({ provider: 1, callId: 1 }, { unique: true });
callLogSchema.index({ createdBy: 1, provider: 1, startTime: -1 });
// Optimized index for analytics queries (assistantId + provider + startTime)
callLogSchema.index({ assistantId: 1, provider: 1, startTime: -1 });

// Method to transform to user-friendly format
callLogSchema.methods.toUserFormat = function () {
  return {
    id: this._id,
    callId: this.callId,
    assistantId: this.assistantId,
    provider: this.provider,
    assistantPhoneNumber: this.assistantPhoneNumber || "N/A",
    customerPhoneNumber: this.customerPhoneNumber || "N/A",
    callDirection: this.callDirection,
    callType: this.callType,
    callStatus: this.callStatus,
    endedReason: this.endedReason || this.disconnectionReason || "N/A",
    successEvaluation: this.successEvaluation,
    callSuccessful: this.callSuccessful,
    startTime: this.startTime,
    endTime: this.endTime,
    duration: this.duration,
    cost: this.cost,
    providerCost: this.providerCost,
    transcript: this.transcript || "",
    messages: this.messages || [],
    recording: this.recording || {},
    callAnalysis: this.callAnalysis,
    postCallAnalysisData: this.postCallAnalysisData,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model("CallLog", callLogSchema);

