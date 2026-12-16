const mongoose = require("mongoose");

const fileSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    filename: { type: String, required: true },
    path: { type: String, required: true },
    size: { type: Number, required: true },
    mimetype: { type: String, required: true },
    provider: { type: String, enum: ["vapi", "retell"], required: true },
    uploadedAt: { type: Date, default: Date.now },
    externalFileId: { type: String }, // ID from external provider (Vapi, Retell, etc.)
    
    // User and Knowledge Base Integration
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    usedInKnowledgeBases: [{ type: String }], // Array of KB IDs using this file
    
    // File Status
    isActive: { type: Boolean, default: true },
    isProcessed: { type: Boolean, default: false }, // Processing status
    processingError: { type: String }, // Error during processing
    
    // Metadata
    lastUsed: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

// Indexes for efficient querying
fileSchema.index({ uploadedBy: 1 });
fileSchema.index({ provider: 1, uploadedBy: 1 });
fileSchema.index({ isActive: 1, uploadedBy: 1 });

// Method to get user-friendly file data
fileSchema.methods.toUserFormat = function() {
  return {
    id: this._id,
    originalName: this.originalName,
    filename: this.filename,
    size: this.size,
    mimetype: this.mimetype,
    provider: this.provider,
    externalFileId: this.externalFileId,
    usedInKnowledgeBases: this.usedInKnowledgeBases,
    isActive: this.isActive,
    isProcessed: this.isProcessed,
    processingError: this.processingError,
    uploadedAt: this.uploadedAt,
    lastUsed: this.lastUsed,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
};

// Method to check if file can be deleted
fileSchema.methods.canDelete = function() {
  return this.usedInKnowledgeBases.length === 0;
};

// Method to add knowledge base association
fileSchema.methods.addToKnowledgeBase = function(kbId) {
  if (!this.usedInKnowledgeBases.includes(kbId)) {
    this.usedInKnowledgeBases.push(kbId);
    this.lastUsed = new Date();
  }
};

// Method to remove knowledge base association
fileSchema.methods.removeFromKnowledgeBase = function(kbId) {
  this.usedInKnowledgeBases = this.usedInKnowledgeBases.filter(id => id !== kbId);
};

module.exports = mongoose.model("File", fileSchema);
