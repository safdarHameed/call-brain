const mongoose = require("mongoose");
const { Schema } = mongoose;

const agencyPlanSchema = new Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g., "Starter", "Growth"
    description: { type: String, trim: true },
    limits: {
      max_clients: { type: Number, default: 5 }, // -1 means unlimited
      // Add more agency-level limits as needed
    },
    stripe_product_id: { type: String },
    prices: [
      {
        interval: { type: String, enum: ["month"], required: true },
        amount: { type: Number, required: true }, // in cents
        stripe_price_id: { type: String, required: true },
        stripe_product_id: { type: String }, // Optional, for reference
      },
    ],
    trial_days: { type: Number, default: 0 }, // Number of free trial days
    is_default: { type: Boolean, default: false }, // Auto-assign to new agencies
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true }, // Admin who owns this plan
    stripe_account_id: { type: String, required: true }, // Stripe account that owns this plan
    // Visibility settings
    visibility: {
      type: String,
      enum: ["all", "specific"],
      default: "all", // "all" = visible to all agencies, "specific" = only visible to allowed_agencies
    },
    allowed_agencies: [{ type: Schema.Types.ObjectId, ref: "User" }], // Only used when visibility is "specific"
  },
  { timestamps: true }
);

module.exports = mongoose.model("AgencyPlan", agencyPlanSchema);
