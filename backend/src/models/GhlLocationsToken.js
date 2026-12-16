const mongoose = require("mongoose");

const GhlLocationTokenSchema = new mongoose.Schema(
  {
    locationId: {
      type: String,
      required: function () {
        return this.userType !== "Company";
      },
      unique: true,
      sparse: true, // Allows null values but enforces uniqueness for non-null values
      index: true,
    },
    companyId: { type: String },
    userId: { type: String },
    userType: { type: String },
    access_token: { type: String, required: true },
    refresh_token: { type: String, required: true },
    scope: { type: String },
    token_type: { type: String },
    expires_at: { type: Date, required: true, index: true },
    needsReinstall: { type: Boolean, default: false, index: true },
    // Link to the agency that installed the app
    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
  },
  { timestamps: true }
);

// Custom validation: Company tokens must have companyId, Location tokens must have locationId
GhlLocationTokenSchema.pre("save", function (next) {
  if (this.userType === "Company") {
    if (!this.companyId) {
      return next(new Error("Company tokens must have a companyId"));
    }
    // Company tokens should not have locationId
    if (this.locationId) {
      this.locationId = undefined;
    }
  } else if (this.userType === "Location") {
    if (!this.locationId) {
      return next(new Error("Location tokens must have a locationId"));
    }
  }
  next();
});

module.exports = mongoose.model("GhlLocationToken", GhlLocationTokenSchema);
