const mongoose = require("mongoose");

const structuredOutputSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    vapiStructuredOutputId: { type: String, required: true }, // ID from VAPI
    schema: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    }, // JSON Schema definition
    // GHL field mappings - maps schema property names to GHL custom field IDs
    ghlFieldMappings: [
      {
        propertyName: { type: String, required: true }, // Property name in the JSON Schema
        ghlCustomField: {
          id: { type: String, required: true },
          name: { type: String },
          fieldKey: { type: String },
          dataType: { type: String },
        },
        missingOnGHL: { type: Boolean, default: false },
      },
    ],
    // Assistant IDs that this structured output is linked to
    assistantIds: [{ type: String }],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    provider: {
      type: String,
      enum: ["vapi"],
      default: "vapi",
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
structuredOutputSchema.index({ createdBy: 1 });
structuredOutputSchema.index({ vapiStructuredOutputId: 1 }, { unique: true });

// Method to convert to user-friendly format
structuredOutputSchema.methods.toUserFormat = function () {
  return {
    id: this._id.toString(),
    name: this.name,
    vapiStructuredOutputId: this.vapiStructuredOutputId,
    schema: this.schema,
    ghlFieldMappings: this.ghlFieldMappings || [],
    assistantIds: this.assistantIds || [],
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model("StructuredOutput", structuredOutputSchema);
