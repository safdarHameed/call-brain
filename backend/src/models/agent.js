const mongoose = require("mongoose");

const agentSchema = new mongoose.Schema(
  {
    agentId: { type: String, required: true, unique: true }, // ID from external provider
    name: { type: String, required: true },
    provider: { type: String, required: true }, // 'vapi', 'retell'

    // Agent configuration fields at first level
    agentName: { type: String }, // Retell uses agentName instead of name
    model: { type: String },
    modelProvider: { type: String }, // 'openai', 'anthropic', etc. - the AI model provider
    temperature: { type: Number },
    maxTokens: { type: Number },
    firstMessage: { type: String }, // Deprecated - use welcomeMessageConfig instead
    // Welcome message configuration (Retell only)
    welcomeMessageConfig: {
      startSpeaker: { type: String, enum: ["user", "agent"], default: "agent" }, // Who speaks first
      welcomeMessageType: {
        type: String,
        enum: ["static", "dynamic"],
        default: "static",
      }, // Static or dynamic message
      welcomeMessage: { type: String }, // Static message content (if welcomeMessageType is "static")
      beginAfterUserSilenceMs: { type: Number }, // Milliseconds to wait before AI speaks (only when startSpeaker is "user")
    },
    systemPrompt: { type: String }, // System prompt for AI model context
    voicemailMessage: { type: String },
    endCallMessage: { type: String },
    toolIds: [{ type: String }],
    knowledgeBaseIds: [{ type: String }], // Track assigned knowledge bases
    postCallAnalysis: [{ type: Object }],
    // Additional configuration fields
    language: { type: String },
    voiceId: { type: String },
    voiceProvider: { type: String, default: "platform" }, // Voice provider: "platform" (vapi) or "premium" (11labs)
    // VAPI assistant configuration fields (at top level, not in voice object)
    backgroundSound: { type: String }, // Background sound preset (VAPI) - e.g., "office", "cafe"
    backgroundSoundUrl: { type: String }, // Custom background sound URL (VAPI) - overrides backgroundSound
    inputMinCharacters: { type: Number }, // Minimum characters for voice input (VAPI)
    punctuationBoundaries: [{ type: String }], // Punctuation boundaries for voice (VAPI)
    webhookUrl: { type: String },

    // Calendar integration fields
    calendarProvider: { type: String, enum: ["ghl", "google"], default: "ghl" },
    calendarId: { type: String }, // GHL calendar ID
    googleCalendarId: { type: String }, // Google Calendar ID
    bookingTag: { type: String },

    // Speech settings for voice agents
    speechSettings: {
      backgroundSound: { type: String, default: "none" },
      responsiveness: { type: Number, min: 1, max: 10, default: 1 },
      interruptionSensitivity: { type: Number, min: 1, max: 10, default: 1 },
      enableBackchanneling: { type: Boolean, default: false },
      backchannelFrequency: { type: Number, min: 0, max: 1, default: 0.8 },
      backchannelWords: [{ type: String }], // Custom backchannel words
      enableSpeechNormalization: { type: Boolean, default: false },
      voiceSpeed: { type: Number, min: 0.5, max: 2, default: 1 },
      volume: { type: Number, min: 0, max: 2, default: 1 },
      reminderMessageFrequency: {
        seconds: { type: Number, default: 10 },
        times: { type: Number, default: 1 },
      },
    },

    // VAPI-specific speech plans
    startSpeakingPlan: {
      waitSeconds: { type: Number, default: 0.4 }, // Wait time before speaking
      smartEndpointingPlan: {
        provider: {
          type: String,
          enum: ["off", "livekit", "vapi", "krisp", "deepgram-flux", "assembly"],
          default: "off",
        },
        // LiveKit specific settings
        waitFunction: { type: String }, // e.g., "200 + 8000 * x"
        // Krisp specific settings
        threshold: { type: Number, min: 0, max: 1, default: 0.5 },
        // Transcription-based detection
        onPunctuationSeconds: { type: Number },
        onNoPunctuationSeconds: { type: Number },
      },
    },
    stopSpeakingPlan: {
      numWords: { type: Number, default: 0 }, // Words needed to interrupt
      voiceSeconds: { type: Number, default: 0.2 }, // Voice activity detection time
      backoffSeconds: { type: Number, default: 1 }, // Pause before resuming
    },
    // Interruption and acknowledgement phrases (VAPI)
    interruptionPhrases: [{ type: String }], // Phrases that trigger immediate interruption
    acknowledgementPhrases: [{ type: String }], // Phrases to ignore (backchanneling)
    // VAPI call timeout settings
    silenceTimeoutSeconds: { type: Number }, // Seconds of silence before call ends
    maxDurationSeconds: { type: Number }, // Maximum call duration in seconds

    // Labels for categorizing and organizing agents
    labels: [{ type: String }], // Array of label strings

    // Store any other custom fields
    customFields: { type: Object, default: {} },

    // Store full response data from external provider
    providerData: { type: Object }, // Full response from Vapi/Retell API

    // Metadata
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    lastUpdated: { type: Date, default: Date.now },

    // Status tracking
    isActive: { type: Boolean, default: true },
    lastSyncedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

// Index for efficient querying by user
agentSchema.index({ createdBy: 1 });
agentSchema.index({ agentId: 1, createdBy: 1 });

// Virtual to get the display name (handles both name and agentName)
agentSchema.virtual("displayName").get(function () {
  return this.name || this.agentName || "Unnamed Agent";
});

// Method to get user-friendly agent data
agentSchema.methods.toUserFormat = function () {
  return {
    id: this.agentId,
    name: this.displayName,
    provider: this.provider,
    model: this.model,
    modelProvider: this.modelProvider,
    temperature: this.temperature,
    maxTokens: this.maxTokens,
    firstMessage: this.firstMessage,
    welcomeMessageConfig: this.welcomeMessageConfig
      ? {
          startSpeaker: this.welcomeMessageConfig.startSpeaker || "agent",
          welcomeMessageType:
            this.welcomeMessageConfig.welcomeMessageType || "static",
          welcomeMessage:
            this.welcomeMessageConfig.welcomeMessage || this.firstMessage || "",
          beginAfterUserSilenceMs:
            this.welcomeMessageConfig.beginAfterUserSilenceMs || null,
        }
      : {
          startSpeaker: "agent",
          welcomeMessageType: "static",
          welcomeMessage: this.firstMessage || "",
          beginAfterUserSilenceMs: null,
        },
    systemPrompt: this.systemPrompt,
    voicemailMessage: this.voicemailMessage,
    endCallMessage: this.endCallMessage,
    toolIds: this.toolIds || [],
    knowledgeBaseIds: this.knowledgeBaseIds || [],
    postCallAnalysis: this.postCallAnalysis,
    language: this.language,
    voiceId: this.voiceId,
    voiceProvider: this.voiceProvider,
    backgroundSound: this.backgroundSound,
    backgroundSoundUrl: this.backgroundSoundUrl,
    inputMinCharacters: this.inputMinCharacters,
    punctuationBoundaries: this.punctuationBoundaries || [],
    webhookUrl: this.webhookUrl,
    calendarProvider: this.calendarProvider,
    calendarId: this.calendarId,
    googleCalendarId: this.googleCalendarId,
    bookingTag: this.bookingTag,
    speechSettings: this.speechSettings || {},
    startSpeakingPlan: this.startSpeakingPlan || {},
    stopSpeakingPlan: this.stopSpeakingPlan || {},
    interruptionPhrases: this.interruptionPhrases || [],
    acknowledgementPhrases: this.acknowledgementPhrases || [],
    silenceTimeoutSeconds: this.silenceTimeoutSeconds,
    maxDurationSeconds: this.maxDurationSeconds,
    labels: this.labels || [],
    customFields: this.customFields || {},

    // Metadata
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    lastSyncedAt: this.lastSyncedAt,
    isActive: this.isActive,
  };
};

// Method to update with new payload data
agentSchema.methods.updateFromPayload = function (newPayload) {
  // Handle name/agentName synchronization - don't update here as it's handled in controller
  // if (newPayload.name !== undefined) this.name = newPayload.name;
  // if (newPayload.agentName !== undefined) this.agentName = newPayload.agentName;

  // Update other fields directly
  if (newPayload.model !== undefined) this.model = newPayload.model;
  if (newPayload.provider !== undefined)
    this.modelProvider = newPayload.provider;
  if (newPayload.temperature !== undefined)
    this.temperature = newPayload.temperature;
  if (newPayload.maxTokens !== undefined) this.maxTokens = newPayload.maxTokens;
  if (newPayload.firstMessage !== undefined)
    this.firstMessage = newPayload.firstMessage;
  if (newPayload.welcomeMessageConfig !== undefined) {
    this.welcomeMessageConfig = {
      ...(this.welcomeMessageConfig || {}),
      ...newPayload.welcomeMessageConfig,
    };
  }
  if (newPayload.systemPrompt !== undefined)
    this.systemPrompt = newPayload.systemPrompt;
  if (newPayload.voicemailMessage !== undefined)
    this.voicemailMessage = newPayload.voicemailMessage;
  if (newPayload.endCallMessage !== undefined)
    this.endCallMessage = newPayload.endCallMessage;
  if (newPayload.toolIds !== undefined) this.toolIds = newPayload.toolIds;
  if (newPayload.knowledgeBaseIds !== undefined)
    this.knowledgeBaseIds = newPayload.knowledgeBaseIds;
  if (newPayload.language !== undefined) this.language = newPayload.language;
  if (newPayload.voiceId !== undefined) this.voiceId = newPayload.voiceId;
  if (newPayload.voiceProvider !== undefined)
    this.voiceProvider = newPayload.voiceProvider;
  if (newPayload.backgroundSound !== undefined)
    this.backgroundSound = newPayload.backgroundSound;
  if (newPayload.backgroundSoundUrl !== undefined)
    this.backgroundSoundUrl = newPayload.backgroundSoundUrl;
  if (newPayload.inputMinCharacters !== undefined)
    this.inputMinCharacters = newPayload.inputMinCharacters;
  if (newPayload.punctuationBoundaries !== undefined)
    this.punctuationBoundaries = newPayload.punctuationBoundaries;
  if (newPayload.webhookUrl !== undefined)
    this.webhookUrl = newPayload.webhookUrl;
  if (newPayload.calendarProvider !== undefined)
    this.calendarProvider = newPayload.calendarProvider;
  if (newPayload.calendarId !== undefined)
    this.calendarId = newPayload.calendarId;
  if (newPayload.googleCalendarId !== undefined)
    this.googleCalendarId = newPayload.googleCalendarId;
  if (newPayload.bookingTag !== undefined)
    this.bookingTag = newPayload.bookingTag;
  if (newPayload.postCallAnalysis !== undefined) {
    // Ensure default Retell fields are always present
    if (this.provider === "retell") {
      const { ensureDefaultRetellFields } = require("../utils/retellDefaults");
      this.postCallAnalysis = ensureDefaultRetellFields(
        newPayload.postCallAnalysis
      );
    } else {
      this.postCallAnalysis = newPayload.postCallAnalysis;
    }
  }

  // Update speech settings
  if (newPayload.speechSettings !== undefined) {
    this.speechSettings = {
      ...this.speechSettings,
      ...newPayload.speechSettings,
    };
  }

  // Update VAPI speech plans
  if (newPayload.startSpeakingPlan !== undefined) {
    this.startSpeakingPlan = {
      ...this.startSpeakingPlan,
      ...newPayload.startSpeakingPlan,
      smartEndpointingPlan: newPayload.startSpeakingPlan.smartEndpointingPlan
        ? {
            ...(this.startSpeakingPlan?.smartEndpointingPlan || {}),
            ...newPayload.startSpeakingPlan.smartEndpointingPlan,
          }
        : this.startSpeakingPlan?.smartEndpointingPlan,
    };
  }
  if (newPayload.stopSpeakingPlan !== undefined) {
    this.stopSpeakingPlan = {
      ...this.stopSpeakingPlan,
      ...newPayload.stopSpeakingPlan,
    };
  }
  if (newPayload.interruptionPhrases !== undefined) {
    this.interruptionPhrases = newPayload.interruptionPhrases;
  }
  if (newPayload.acknowledgementPhrases !== undefined) {
    this.acknowledgementPhrases = newPayload.acknowledgementPhrases;
  }
  if (newPayload.silenceTimeoutSeconds !== undefined) {
    this.silenceTimeoutSeconds = newPayload.silenceTimeoutSeconds;
  }
  if (newPayload.maxDurationSeconds !== undefined) {
    this.maxDurationSeconds = newPayload.maxDurationSeconds;
  }
  if (newPayload.labels !== undefined) {
    this.labels = newPayload.labels || [];
  }

  // Merge custom fields
  if (newPayload.customFields) {
    this.customFields = {
      ...this.customFields,
      ...newPayload.customFields,
    };
  }

  this.lastUpdated = new Date();
  this.lastSyncedAt = new Date();
};

module.exports = mongoose.model("Agent", agentSchema);
