const mongoose = require("mongoose");
const { Schema } = mongoose;

const clientPlanSchema = new Schema(
  {
    agency_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true }, // e.g., "Basic", "Pro"
    description: { type: String, trim: true },
    limits: {
      voice_agents: { type: Number, default: 1 }, // -1 for unlimited
      phone_numbers: { type: Number, default: 1 }, // -1 for unlimited
      knowledge_bases: { type: Number, default: 1 }, // -1 for unlimited
      functions: { type: Number, default: 5 }, // -1 for unlimited
      files: { type: Number, default: 10 }, // -1 for unlimited
      monthly_minutes: { type: Number, default: 100 }, // -1 for unlimited
    },
    // Addon credit pricing (set by agency)
    addon_credit_pricing: {
      price_per_minute: { type: Number, required: true, default: 150 }, // in cents (default $1.50/min)
      currency: { type: String, default: "usd" },
      description: { type: String, default: "Addon Credit Purchase" },
      conversionRate: { type: Number, default: 0.66 }, // Calculated: 100 / price_per_minute
    },
    prices: [
      {
        interval: { type: String, enum: ["month"], required: true },
        amount: { type: Number, required: true }, // in cents
        stripe_price_id: { type: String, required: true },
        stripe_product_id: { type: String }, // Optional, for reference
      },
    ],
    trial_days: { type: Number, default: 0 }, // Number of free trial days
    active: { type: Boolean, default: true },
    stripe_account_id: { type: String, required: true }, // Stripe account that owns this plan
    // Visibility settings
    visibility: {
      type: String,
      enum: ["all", "specific"],
      default: "all",
    },
    allowed_clients: [{ type: Schema.Types.ObjectId, ref: "User" }], // Only used when visibility is "specific"
    order: { type: Number, default: 0 }, // For manual ordering
  },
  { timestamps: true }
);

// Pre-save hook to calculate conversionRate
clientPlanSchema.pre("save", function (next) {
  if (
    this.addon_credit_pricing &&
    this.addon_credit_pricing.price_per_minute
  ) {
    // defaults to 0.66 if price is 150 cents (100/150 = 0.666...)
    if (this.addon_credit_pricing.price_per_minute > 0) {
      this.addon_credit_pricing.conversionRate =
        100 / this.addon_credit_pricing.price_per_minute;
    } else {
      this.addon_credit_pricing.conversionRate = 0.66; // Fallback
    }
  }
  next();
});

module.exports = mongoose.model("ClientPlan", clientPlanSchema);
