const mongoose = require("mongoose");

const knowledgeBaseSchema = new mongoose.Schema(
  {
    kbId: { type: String, required: true, unique: true }, // Unique identifier
    name: { type: String, required: true },
    provider: { type: String, required: true, enum: ["vapi", "retell"] },

    // Retell-specific fields
    texts: [
      {
        title: { type: String },
        text: { type: String },
      },
    ],
    urls: [{ type: String }],
    fileIds: [{ type: String }], // References to File model

    // Retell runtime/cache fields from provider
    status: { type: String },
    sources: [{ type: mongoose.Schema.Types.Mixed }],
    autoCrawlingPaths: [{ type: String }],
    enableAutoRefresh: { type: Boolean },
    userModifiedTimestamp: { type: Number },

    // Vapi-specific fields (query tools)
    type: { type: String, enum: ["query"] },
    knowledgeBases: [
      {
        name: { type: String },
        provider: { type: String, default: "google" },
        description: { type: String },
        fileIds: [{ type: String }],
      },
    ],

    // Common fields
    description: { type: String },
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
knowledgeBaseSchema.index({ createdBy: 1 });
knowledgeBaseSchema.index({ provider: 1, createdBy: 1 });
knowledgeBaseSchema.index({ kbId: 1, createdBy: 1 });
knowledgeBaseSchema.index({ isActive: 1, createdBy: 1 });

// Method to get user-friendly knowledge base data
knowledgeBaseSchema.methods.toUserFormat = function () {
  const baseData = {
    id: this.kbId,
    name: this.name,
    provider: this.provider,
    description: this.description,
    isActive: this.isActive,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    linkedToAgents: this.linkedToAgents,
    lastUpdated: this.lastUpdated,
  };

  if (this.provider === "retell") {
    return {
      ...baseData,
      texts: this.texts,
      urls: this.urls,
      fileIds: this.fileIds,
      status: this.status,
      sources: this.sources,
      autoCrawlingPaths: this.autoCrawlingPaths,
      enableAutoRefresh: this.enableAutoRefresh,
      userModifiedTimestamp: this.userModifiedTimestamp,
      linkedToLLMs: this.linkedToLLMs,
    };
  } else if (this.provider === "vapi") {
    return {
      ...baseData,
      type: this.type,
      knowledgeBases: this.knowledgeBases,
      fileIds: this.fileIds,
    };
  }

  return baseData;
};

// Method to get Retell knowledge base format
knowledgeBaseSchema.methods.toRetellFormat = function () {
  if (this.provider !== "retell") {
    throw new Error("Knowledge base is not a Retell knowledge base");
  }

  return {
    knowledge_base_name: this.name,
    knowledge_base_texts: this.texts || [],
    knowledge_base_urls: this.urls || [],
    // Files will be handled separately as streams
  };
};

// Method to update from payload
knowledgeBaseSchema.methods.updateFromPayload = function (newPayload) {
  // Update common fields
  if (newPayload.name !== undefined) this.name = newPayload.name;
  if (newPayload.description !== undefined)
    this.description = newPayload.description;
  if (newPayload.fileIds !== undefined) this.fileIds = newPayload.fileIds;

  // Update provider-specific fields
  if (this.provider === "retell") {
    if (newPayload.texts !== undefined) this.texts = newPayload.texts;
    if (newPayload.urls !== undefined) this.urls = newPayload.urls;
  } else if (this.provider === "vapi") {
    if (newPayload.type !== undefined) this.type = newPayload.type;
    if (newPayload.knowledgeBases !== undefined)
      this.knowledgeBases = newPayload.knowledgeBases;
  }

  this.lastUpdated = new Date();
};

// Method to add agent association
knowledgeBaseSchema.methods.addToAgent = function (agentId) {
  if (!this.linkedToAgents.includes(agentId)) {
    this.linkedToAgents.push(agentId);
    this.lastUpdated = new Date();
  }
};

// Method to remove agent association
knowledgeBaseSchema.methods.removeFromAgent = function (agentId) {
  this.linkedToAgents = this.linkedToAgents.filter((id) => id !== agentId);
  this.lastUpdated = new Date();
};

// Method to add LLM association (Retell only)
knowledgeBaseSchema.methods.addToLLM = function (llmId) {
  if (this.provider === "retell" && !this.linkedToLLMs.includes(llmId)) {
    this.linkedToLLMs.push(llmId);
    this.lastUpdated = new Date();
  }
};

// Method to remove LLM association (Retell only)
knowledgeBaseSchema.methods.removeFromLLM = function (llmId) {
  if (this.provider === "retell") {
    this.linkedToLLMs = this.linkedToLLMs.filter((id) => id !== llmId);
    this.lastUpdated = new Date();
  }
};

module.exports = mongoose.model("KnowledgeBase", knowledgeBaseSchema);
