const mongoose = require("mongoose");
const { Schema } = mongoose;

const subscriptionSchema = new Schema(
  {
    client_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    agency_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    client_plan_id: { type: Schema.Types.ObjectId, ref: "ClientPlan" },
    agency_plan_id: { type: Schema.Types.ObjectId, ref: "AgencyPlan" },
    plan_type: {
      type: String,
      enum: ["agency_plan", "client_plan"],
      required: true,
    },
    stripe_subscription_id: { type: String, required: true },
    stripe_customer_id: { type: String, required: true },
    stripe_account_id: { type: String, required: true },
    status: {
      type: String,
      enum: ["active", "canceled", "past_due", "incomplete", "trialing"],
      default: "active",
    },
    current_period_end: { type: Date },
    trial_end: { type: Date },
    cancel_at_period_end: { type: Boolean, default: false }, // Scheduled cancel at period end
    canceled_at: { type: Date }, // When cancellation was requested
    cancellation_effective_date: { type: Date }, // When cancellation takes effect
  },
  { timestamps: true }
);

module.exports = mongoose.model("Subscription", subscriptionSchema);
