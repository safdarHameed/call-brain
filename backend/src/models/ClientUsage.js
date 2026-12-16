const mongoose = require("mongoose");
const { Schema } = mongoose;

const clientUsageSchema = new Schema(
  {
    // Client who owns this usage record
    client_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Agency that manages this client
    agency_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Current billing period (YYYY-MM format)
    billing_period: {
      type: String,
      required: true,
      index: true,
    },

    // Monthly plan limits and usage
    monthly_plan: {
      plan_id: { type: Schema.Types.ObjectId, ref: "ClientPlan" },
      minutes_limit: { type: Number, default: 0 },
      minutes_used: { type: Number, default: 0 },
      reset_date: { type: Date, required: true }, // When monthly credits reset
    },

    // Usage breakdown by type
    usage_breakdown: {
      monthly_plan_used: { type: Number, default: 0 },
    },

    // Current status
    status: {
      type: String,
      enum: ["active", "limit_exceeded", "suspended"],
      default: "active",
    },

    // Last usage update
    last_usage_update: { type: Date, default: Date.now },

    // Metadata
    is_active: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    // Add compound index for efficient queries
    indexes: [
      { client_id: 1, billing_period: 1 },
      { agency_id: 1, billing_period: 1 },
      { billing_period: 1, status: 1 },
    ],
  }
);

// Method to add usage minutes
clientUsageSchema.methods.addUsage = function (minutes, usageType = "call") {
  // Only use monthly plan credits
  if (this.monthly_plan.minutes_used < this.monthly_plan.minutes_limit) {
    const monthlyRemaining =
      this.monthly_plan.minutes_limit - this.monthly_plan.minutes_used;
    const monthlyToUse = Math.min(minutes, monthlyRemaining);

    this.monthly_plan.minutes_used += monthlyToUse;
    this.usage_breakdown.monthly_plan_used += monthlyToUse;
    minutes -= monthlyToUse;
  }

  // If still have minutes, it's over monthly limit
  // (Don't handle here - let the calling code handle with User.credits)

  // Update status based on usage
  this.updateStatus();
  this.last_usage_update = new Date();

  return this;
};

// Method to update status based on current usage
clientUsageSchema.methods.updateStatus = function () {
  if (this.monthly_plan.minutes_used >= this.monthly_plan.minutes_limit) {
    this.status = "limit_exceeded";
  } else {
    this.status = "active";
  }
};

// Method to reset monthly usage (called monthly)
clientUsageSchema.methods.resetMonthlyUsage = function () {
  this.monthly_plan.minutes_used = 0;
  this.usage_breakdown.monthly_plan_used = 0;
  this.updateStatus();
  return this;
};

// Method to update plan limits (when client changes plans)
clientUsageSchema.methods.updatePlanLimits = function (
  newPlanId,
  newMonthlyLimit
) {
  this.monthly_plan.plan_id = newPlanId;
  this.monthly_plan.minutes_limit = newMonthlyLimit;
  this.updateStatus();
  return this;
};

// Method to get current usage summary
clientUsageSchema.methods.getUsageSummary = function () {
  return {
    monthly_plan: {
      limit: this.monthly_plan.minutes_limit,
      used: this.monthly_plan.minutes_used,
      remaining: Math.max(
        0,
        this.monthly_plan.minutes_limit - this.monthly_plan.minutes_used
      ),
    },
    total: {
      limit: this.monthly_plan.minutes_limit,
      used: this.monthly_plan.minutes_used,
      remaining: Math.max(
        0,
        this.monthly_plan.minutes_limit - this.monthly_plan.minutes_used
      ),
    },
    status: this.status,
    reset_date: this.monthly_plan.reset_date,
  };
};

// Static method to get or create usage record for a client
clientUsageSchema.statics.getOrCreateUsage = async function (
  clientId,
  agencyId,
  billingPeriod
) {
  let usage = await this.findOne({
    client_id: clientId,
    billing_period: billingPeriod,
  });

  if (!usage) {
    // Get client's current plan to set limits
    const Subscription = require("./Subscription");
    const ClientPlan = require("./ClientPlan");

    const subscription = await Subscription.findOne({
      client_id: clientId,
      status: "active",
    }).populate("client_plan_id");

    const monthlyLimit =
      subscription?.client_plan_id?.limits?.monthly_minutes || 0;

    // Calculate next reset date (first day of next month)
    const [year, month] = billingPeriod.split("-");
    const resetDate = new Date(parseInt(year), parseInt(month), 1);

    usage = await this.create({
      client_id: clientId,
      agency_id: agencyId,
      billing_period: billingPeriod,
      monthly_plan: {
        plan_id: subscription?.client_plan_id?._id,
        minutes_limit: monthlyLimit,
        minutes_used: 0,
        reset_date: resetDate,
      },
      usage_breakdown: {
        monthly_plan_used: 0,
      },
    });
  }

  return usage;
};

// Static method to get current billing period (YYYY-MM format)
clientUsageSchema.statics.getCurrentBillingPeriod = function () {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

module.exports = mongoose.model("ClientUsage", clientUsageSchema);
