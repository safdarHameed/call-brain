const mongoose = require("mongoose");
const { Schema } = mongoose;

const creditPurchaseSchema = new Schema(
  {
    // User who made the purchase
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Purchase details
    dollarAmount: {
      type: Number,
      required: true,
      min: 10, // Minimum $10 purchase
    },

    creditsPurchased: {
      type: Number,
      required: true,
      min: 0,
    },

    // Conversion rate used (for audit trail)
    conversionRate: {
      type: Number,
      default: 1.017, // $1 = 1.017 credits
    },

    // Stripe payment details
    stripePaymentIntentId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    stripeCustomerId: {
      type: String,
      required: true,
    },

    // Payment status
    status: {
      type: String,
      enum: ["pending", "processing", "succeeded", "failed", "canceled"],
      default: "pending",
      index: true,
    },

    // Credit application tracking
    creditsApplied: {
      type: Boolean,
      default: false,
    },

    appliedAt: {
      type: Date,
    },

    // Error tracking
    errorMessage: {
      type: String,
    },

    // Timestamps
    purchasedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    paidAt: {
      type: Date,
    },

    // Metadata
    metadata: {
      paymentMethod: String, // "card", "bank_transfer", etc.
      receiptUrl: String,
      notes: String,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save middleware to calculate credits
creditPurchaseSchema.pre("save", function (next) {
  if (this.isModified("dollarAmount") || this.isModified("conversionRate")) {
    this.creditsPurchased = this.dollarAmount * this.conversionRate;
  }
  next();
});

// Method to mark as paid
creditPurchaseSchema.methods.markAsPaid = function (stripeData = {}) {
  this.status = "succeeded";
  this.paidAt = new Date();

  if (stripeData.paymentMethod) {
    this.metadata.paymentMethod = stripeData.paymentMethod;
  }
  if (stripeData.receiptUrl) {
    this.metadata.receiptUrl = stripeData.receiptUrl;
  }

  return this;
};

// Method to mark as failed
creditPurchaseSchema.methods.markAsFailed = function (errorMessage) {
  this.status = "failed";
  this.errorMessage = errorMessage;
  return this;
};

// Method to mark credits as applied
creditPurchaseSchema.methods.markCreditsApplied = function () {
  this.creditsApplied = true;
  this.appliedAt = new Date();
  return this;
};

// Static method to get user's purchase history
creditPurchaseSchema.statics.getUserPurchaseHistory = async function (
  userId,
  limit = 50,
  offset = 0
) {
  return await this.find({ userId })
    .sort({ purchasedAt: -1 })
    .limit(limit)
    .skip(offset)
    .lean();
};

// Static method to get successful purchases for user
creditPurchaseSchema.statics.getUserSuccessfulPurchases = async function (
  userId
) {
  return await this.find({
    userId,
    status: "succeeded",
    creditsApplied: true,
  }).sort({ purchasedAt: -1 });
};

// Static method to get pending purchases that need credit application
creditPurchaseSchema.statics.getPendingCreditApplications = async function () {
  return await this.find({
    status: "succeeded",
    creditsApplied: false,
  }).populate("userId", "email");
};

module.exports = mongoose.model("CreditPurchase", creditPurchaseSchema);
