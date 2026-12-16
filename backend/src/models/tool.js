const mongoose = require("mongoose");

const toolSchema = new mongoose.Schema(
  {
    toolId: { type: String, required: true, unique: true }, // Unique identifier
    name: { type: String, required: true },
    provider: { type: String, required: true, enum: ["vapi", "retell"] },

    // Retell-specific fields
    url: { type: String },
    description: { type: String },
    speak_during_execution: { type: Boolean },
    speak_after_execution: { type: Boolean },
    execution_message_description: { type: String },
    timeout_ms: { type: Number, min: 1000, max: 600000 },

    // Vapi-specific fields
    type: { type: String, enum: ["function"] }, // Only function type for this endpoint
    async: { type: Boolean },
    function: { type: Object },
    server: { type: Object },
    isBuiltIn: {
      type: Boolean,
      default: false,
    },
    // Common fields
    parameters: { type: Object },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isActive: { type: Boolean, default: true },

    // Tracking associations
    linkedToLLMs: [{ type: String }], // Track LLM associations for Retell
    linkedToAgents: [{ type: String }], // Track agent associations

    // Metadata
    lastUpdated: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
toolSchema.index({ createdBy: 1 });
toolSchema.index({ provider: 1, createdBy: 1 });
toolSchema.index({ toolId: 1, createdBy: 1 });
toolSchema.index({ isActive: 1, createdBy: 1 });

// Method to get user-friendly tool data
toolSchema.methods.toUserFormat = function () {
  const baseData = {
    id: this.toolId,
    name: this.name,
    provider: this.provider,
    parameters: this.parameters,
    isActive: this.isActive,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    isBuiltIn: this.isBuiltIn,
    linkedToAgents: this.linkedToAgents,
  };

  if (this.provider === "retell") {
    return {
      ...baseData,
      url: this.url,
      description: this.description,
      speak_during_execution: this.speak_during_execution,
      speak_after_execution: this.speak_after_execution,
      execution_message_description: this.execution_message_description,
      timeout_ms: this.timeout_ms,
    };
  } else if (this.provider === "vapi") {
    return {
      ...baseData,
      type: this.type,
      async: this.async,
      function: this.function,
      server: this.server,
    };
  }

  return baseData;
};

// Method to get Retell tool format for LLM
toolSchema.methods.toRetellFormat = function () {
  if (this.provider !== "retell") {
    throw new Error("Tool is not a Retell tool");
  }

  return {
    type: "custom",
    name: this.name,
    url: this.url,
    description: this.description,
    speak_during_execution: this.speak_during_execution,
    speak_after_execution: this.speak_after_execution,
    parameters: this.parameters,
    execution_message_description: this.execution_message_description,
    timeout_ms: this.timeout_ms,
  };
};

// Method to update from payload
toolSchema.methods.updateFromPayload = function (newPayload) {
  // Update provider-specific fields first
  if (this.provider === "retell") {
    // For Retell, update direct fields
    if (newPayload.name !== undefined) this.name = newPayload.name;
    if (newPayload.parameters !== undefined)
      this.parameters = newPayload.parameters;
    if (newPayload.url !== undefined) this.url = newPayload.url;
    if (newPayload.description !== undefined)
      this.description = newPayload.description;
    if (newPayload.speak_during_execution !== undefined)
      this.speak_during_execution = newPayload.speak_during_execution;
    if (newPayload.speak_after_execution !== undefined)
      this.speak_after_execution = newPayload.speak_after_execution;
    if (newPayload.execution_message_description !== undefined)
      this.execution_message_description =
        newPayload.execution_message_description;
    if (newPayload.timeout_ms !== undefined)
      this.timeout_ms = newPayload.timeout_ms;
  } else if (this.provider === "vapi") {
    // For Vapi, update nested function object and sync top-level fields
    if (newPayload.type !== undefined) this.type = newPayload.type;
    if (newPayload.async !== undefined) this.async = newPayload.async;
    if (newPayload.function !== undefined) {
      this.function = newPayload.function;
      // Sync top-level name and parameters from function object
      if (newPayload.function.name !== undefined) {
        this.name = newPayload.function.name;
      }
      if (newPayload.function.parameters !== undefined) {
        this.parameters = newPayload.function.parameters;
      }
    }
    if (newPayload.server !== undefined) this.server = newPayload.server;

    // Also allow direct updates to name and parameters for Vapi
    if (newPayload.name !== undefined) this.name = newPayload.name;
    if (newPayload.parameters !== undefined)
      this.parameters = newPayload.parameters;
  }

  this.lastUpdated = new Date();
};

module.exports = mongoose.model("Tool", toolSchema);
