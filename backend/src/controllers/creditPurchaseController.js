const CreditPurchase = require("../models/CreditPurchase");
const User = require("../models/user");
const Subscription = require("../models/Subscription");
const ClientPlan = require("../models/ClientPlan");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const stripeConnectService = require("../services/stripe/stripeConnectService");
const PhoneNumberService = require("../services/phoneNumberService");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");

/**
 * Create a credit purchase and charge saved card
 * POST /api/credits/purchase
 */
const purchaseCredits = catchAsync(async (req, res) => {
  const { amount } = req.body; // Dollar amount
  const userId = req.user.id;

  // Validate amount
  if (!amount || amount < 10) {
    throw new AppError("Minimum purchase amount is $10", 400);
  }

  // Get user
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  // Get user's active subscription to get Stripe customer ID and agency info
  const subscription = await Subscription.findOne({
    client_id: userId,
    status: { $in: ["active", "trialing"] },
  })
    .populate("agency_id")
    .populate("client_plan_id");

  if (!subscription || !subscription.stripe_customer_id) {
    throw new AppError(
      "No active subscription found. Please set up a subscription first.",
      400
    );
  }

  // Get agency's connected Stripe account
  const agency = subscription.agency_id;
  if (!agency || !agency.stripeAccountId) {
    throw new AppError(
      "Agency Stripe account not connected. Please contact your agency.",
      400
    );
  }

  // Get conversion rate from the plan based on price_per_minute
  // Logic: 100 cents ($1) / price_per_minute (in cents) = credits per dollar
  let conversionRate = 1.017; // Default fallback (approx $1.50/min => 1.5 min per dollar if not configured properly, handled below)
  
  const pricePerMinute = subscription.client_plan_id?.addon_credit_pricing?.price_per_minute || 150; // Default 150 cents
  if (pricePerMinute > 0) {
    conversionRate = 100 / pricePerMinute;
  } else {
    // Fallback if price is 0 or invalid - use default
    conversionRate = 100 / 150; 
  }

  // Check if customer has a default payment method
  let defaultPaymentMethod;
  try {
    const customer = await stripe.customers.retrieve(
      subscription.stripe_customer_id,
      {
        stripeAccount: agency.stripeAccountId,
      }
    );

    console.log("Customer details:", {
      customerId: customer.id,
      hasDefaultPaymentMethod:
        !!customer.invoice_settings?.default_payment_method,
      paymentMethods: customer.invoice_settings?.default_payment_method,
    });

    if (!customer.invoice_settings?.default_payment_method) {
      throw new AppError(
        "No default payment method found. Please update your payment method in the customer portal.",
        400
      );
    }

    defaultPaymentMethod = customer.invoice_settings.default_payment_method;
  } catch (error) {
    console.error("Error checking customer:", error);
    throw new AppError(
      "Unable to verify payment method. Please try again or contact support.",
      400
    );
  }

  // Calculate credits using conversion rate from plan
  const creditsPurchased = amount * conversionRate;

  try {
    // Debug: Log the payment details
    console.log("Creating payment intent with:", {
      amount: Math.round(amount * 100),
      currency: "usd",
      customer: subscription.stripe_customer_id,
      agencyAccountId: agency.stripeAccountId,
      userId,
    });

    // Create PaymentIntent with saved card using agency's connected account
    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount: Math.round(amount * 100), // Convert to cents
        currency: "usd",
        customer: subscription.stripe_customer_id,
        payment_method: defaultPaymentMethod, // Use the specific payment method
        confirm: true, // Confirm immediately
        off_session: true, // This is an off-session payment
        metadata: {
          userId: userId,
          purchaseType: "credit_purchase",
          credits: creditsPurchased.toString(),
        },
      },
      {
        stripeAccount: agency.stripeAccountId, // Use agency's connected account
      }
    );

    // Create credit purchase record
    const creditPurchase = new CreditPurchase({
      userId: userId,
      dollarAmount: amount,
      creditsPurchased: creditsPurchased,
      conversionRate: conversionRate,
      stripePaymentIntentId: paymentIntent.id,
      stripeCustomerId: subscription.stripe_customer_id,
      status: "pending",
    });

    await creditPurchase.save();

    // Debug: Log the payment intent details
    console.log("PaymentIntent created:", {
      id: paymentIntent.id,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      payment_method_types: paymentIntent.payment_method_types,
      latest_charge: paymentIntent.latest_charge,
      charges: paymentIntent.charges,
    });

    // Payment is already confirmed, check the status
    if (paymentIntent.status === "succeeded") {
      // Idempotency Check: ONE-TIME ATOMIC UPDATE
      // Only proceed if credits have NOT been applied yet
      const processedPurchase = await CreditPurchase.findOneAndUpdate(
        { _id: creditPurchase._id, creditsApplied: false },
        {
          status: "succeeded",
          creditsApplied: true,
          processedAt: new Date(),
          $set: {
            "metadata.paymentMethod": paymentIntent.payment_method_types?.[0] || "card",
            "metadata.receiptUrl": paymentIntent.latest_charge
              ? `https://dashboard.stripe.com/payments/${paymentIntent.latest_charge}`
              : undefined,
          }
        },
        { new: true }
      );

      // Only apply credits if WE won the race condition
      if (processedPurchase) {
        await applyCreditsToUser(userId, creditsPurchased);
      } else {
        console.log(`Purchase ${creditPurchase._id} already processed. Skipping credit application.`);
      }

      // Send success response immediately
      // Note: If race lost, processedPurchase is null, but payment succeeded, so we still return success 
      // (credits were applied by the other process)

      // Send success response immediately
      const response = successResponse(res, {
        message: "Credits purchased successfully",
        data: {
          purchaseId: creditPurchase._id,
          amount: amount,
          creditsPurchased: creditsPurchased,
          status: "succeeded",
          receiptUrl: paymentIntent.latest_charge
            ? `https://dashboard.stripe.com/payments/${paymentIntent.latest_charge}`
            : undefined,
        },
      });

      // Reassign phone numbers asynchronously (don't wait for it)
      setImmediate(async () => {
        try {
          console.log(
            `Reassigning phone numbers for client ${userId} after credit purchase (async)`
          );
          const reassignmentResult =
            await PhoneNumberService.reassignAllPhoneNumbers(
              userId,
              "credit_purchase",
              userId // Use client credentials for reassignment
            );
          console.log(
            "Phone number reassignment result (async):",
            reassignmentResult
          );
        } catch (reassignmentError) {
          console.error(
            "Error reassigning phone numbers after credit purchase (async):",
            reassignmentError
          );
          // Don't fail the credit purchase if reassignment fails
        }
      });

      return response;
    } else {
      // Payment failed
      creditPurchase.markAsFailed("Payment confirmation failed");
      await creditPurchase.save();

      throw new AppError("Payment failed. Please try again.", 400);
    }
  } catch (error) {
    console.error("Credit purchase error:", {
      error: error.message,
      type: error.type,
      code: error.code,
      decline_code: error.decline_code,
      param: error.param,
      userId,
      customerId: subscription.stripe_customer_id,
      agencyAccountId: agency.stripeAccountId,
      amount,
    });

    if (error.type === "StripeCardError") {
      throw new AppError(`Payment failed: ${error.message}`, 400);
    } else if (error.type === "StripeInvalidRequestError") {
      console.error("Invalid request details:", {
        param: error.param,
        message: error.message,
      });
      throw new AppError(`Invalid payment method: ${error.message}`, 400);
    } else {
      throw new AppError(`Payment processing failed: ${error.message}`, 500);
    }
  }
});

/**
 * Get user's credit balance
 * GET /api/credits/balance
 */
const getCreditBalance = catchAsync(async (req, res) => {
  const userId = req.user.id;

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }
  
  console.log(user, "Credits");

  return successResponse(res, {
    message: "Credit balance retrieved successfully",
    data: {
      balance: user.credits.balance,
      totalPurchased: user.credits.totalPurchased,
      totalUsed: user.credits.totalUsed,
      lastUpdated: user.credits.lastUpdated,
    },
  });
});

/**
 * Get user's purchase history
 * GET /api/credits/history
 */
const getPurchaseHistory = catchAsync(async (req, res) => {
  const userId = req.user.id;
  const { limit = 50, offset = 0 } = req.query;

  const purchases = await CreditPurchase.getUserPurchaseHistory(
    userId,
    parseInt(limit),
    parseInt(offset)
  );

  return successResponse(res, {
    message: "Purchase history retrieved successfully",
    data: purchases,
  });
});

/**
 * Calculate credits for a given dollar amount
 * POST /api/credits/calculate
 */
const calculateCredits = catchAsync(async (req, res) => {
  const { amount } = req.body;
  const userId = req.user.id;

  if (!amount || amount < 10) {
    throw new AppError("Minimum purchase amount is $10", 400);
  }

  // Get user's active subscription to get the plan's conversion rate
  const subscription = await Subscription.findOne({
    client_id: userId,
    status: { $in: ["active", "trialing"] },
  }).populate("client_plan_id");

  // Get conversion rate from the plan based on price_per_minute
  // Logic: 100 cents ($1) / price_per_minute (in cents) = credits per dollar
  let conversionRate = 1.017; 
  
  const pricePerMinute = subscription.client_plan_id?.addon_credit_pricing?.price_per_minute || 150;
  if (pricePerMinute > 0) {
    conversionRate = 100 / pricePerMinute;
  } else {
    conversionRate = 100 / 150;
  }

  const credits = amount * conversionRate;

  return successResponse(res, {
    message: "Credits calculated successfully",
    data: {
      dollarAmount: amount,
      credits: credits,
      conversionRate: conversionRate,
    },
  });
});

/**
 * Handle webhook for successful payments (backup method)
 * This is called from webhook controller
 */
const handleSuccessfulPayment = async (paymentIntentId) => {
  try {
    const creditPurchase = await CreditPurchase.findOne({
      stripePaymentIntentId: paymentIntentId,
    });

    if (!creditPurchase) {
      console.error(
        `Credit purchase not found for payment intent: ${paymentIntentId}`
      );
      return;
    }

    // Idempotency Check: ONE-TIME ATOMIC UPDATE
    // Only proceed if credits have NOT been applied yet
    const processedPurchase = await CreditPurchase.findOneAndUpdate(
      { _id: creditPurchase._id, creditsApplied: false },
      {
        status: "succeeded",
        creditsApplied: true,
        processedAt: new Date(),
        // For webhook we assume marksAsPaid equivalent logic
      },
      { new: true }
    );

    if (!processedPurchase) {
       console.log(
        `Credits already applied for purchase: ${creditPurchase._id} (detected by atomic check)`
      );
      return;
    }

    // Apply credits to user (only if we updated the purchase doc)
    await applyCreditsToUser(
      creditPurchase.userId,
      creditPurchase.creditsPurchased
    );

    // Reassign phone numbers after successful credit purchase (webhook)
    // Run in background to prevent webhook timeout
    (async () => {
      try {
        console.log(
          `Reassigning phone numbers for client ${creditPurchase.userId} after credit purchase (webhook)`
        );
        const reassignmentResult =
          await PhoneNumberService.reassignAllPhoneNumbers(
            creditPurchase.userId,
            "credit_purchase_webhook",
            creditPurchase.userId // Use client credentials for reassignment
          );
        console.log(
          "Phone number reassignment result (webhook):",
          reassignmentResult
        );
      } catch (reassignmentError) {
        console.error(
          "Error reassigning phone numbers after credit purchase (webhook):",
          reassignmentError
        );
        // Don't fail the credit application if reassignment fails
      }
    })().catch(err => console.error("Background credit purchase reassignment error:", err));

    console.log(
      `Credits applied for purchase ${creditPurchase._id}: ${creditPurchase.creditsPurchased} credits`
    );
  } catch (error) {
    console.error("Error handling successful payment:", error);
    throw error;
  }
};

/**
 * Apply credits to user balance
 * Private method used internally
 */
const applyCreditsToUser = async (userId, credits) => {
  const updatedUser = await User.findByIdAndUpdate(
    userId,
    {
      $inc: { 
        "credits.balance": credits,
        "credits.totalPurchased": credits
      },
      $set: { "credits.lastUpdated": new Date() }
    },
    { new: true }
  );

  if (!updatedUser) {
    throw new Error(`User not found: ${userId}`);
  }
};

/**
 * Use credits from user balance
 * Private method used by usage system
 */
const useCredits = async (userId, credits) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  if (user.credits.balance < credits) {
    throw new Error(
      `Insufficient credits. Available: ${user.credits.balance}, Required: ${credits}`
    );
  }

  user.credits.balance -= credits;
  user.credits.totalUsed += credits;
  user.credits.lastUpdated = new Date();

  await user.save();
};

/**
 * Get user's auto-recharge settings
 * GET /api/credits/auto-recharge
 */
const getAutoRechargeSettings = catchAsync(async (req, res) => {
  const userId = req.user.id;

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  return successResponse(res, {
    message: "Auto-recharge settings retrieved successfully",
    data: {
      enabled: user.credits.autoRecharge?.enabled || false,
      threshold: user.credits.autoRecharge?.threshold || 0,
      rechargeAmount: user.credits.autoRecharge?.rechargeAmount || 0,
    },
  });
});

/**
 * Update user's auto-recharge settings
 * PUT /api/credits/auto-recharge
 */
const updateAutoRechargeSettings = catchAsync(async (req, res) => {
  const userId = req.user.id;
  const { enabled, threshold, rechargeAmount } = req.body;

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  // Validate threshold (must be >= 0)
  if (threshold !== undefined && (threshold < 0 || !Number.isFinite(threshold))) {
    throw new AppError("Threshold must be a non-negative number", 400);
  }

  // Validate recharge amount (must be >= 10 if enabled)
  if (enabled && rechargeAmount !== undefined) {
    if (rechargeAmount < 10 || !Number.isFinite(rechargeAmount)) {
      throw new AppError(
        "Recharge amount must be at least $10 when auto-recharge is enabled",
        400
      );
    }
  }

  // Update settings
  if (enabled !== undefined) {
    user.credits.autoRecharge.enabled = enabled;
  }
  if (threshold !== undefined) {
    user.credits.autoRecharge.threshold = threshold;
  }
  if (rechargeAmount !== undefined) {
    user.credits.autoRecharge.rechargeAmount = rechargeAmount;
  }

  await user.save();

  return successResponse(res, {
    message: "Auto-recharge settings updated successfully",
    data: {
      enabled: user.credits.autoRecharge.enabled,
      threshold: user.credits.autoRecharge.threshold,
      rechargeAmount: user.credits.autoRecharge.rechargeAmount,
    },
  });
});

/**
 * Trigger auto-recharge if enabled and threshold is met
 * This is called internally by usageService when balance drops below threshold
 * @param {string} userId - User ID
 * @returns {Promise<{triggered: boolean, amount?: number, error?: string}>}
 */
const triggerAutoRecharge = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      return { triggered: false, error: "User not found" };
    }

    // Check if auto-recharge is enabled
    if (!user.credits.autoRecharge?.enabled) {
      return { triggered: false, error: "Auto-recharge is disabled" };
    }

    // Check if threshold is set
    const threshold = user.credits.autoRecharge.threshold || 0;
    if (threshold <= 0) {
      return { triggered: false, error: "Threshold not set" };
    }

    // Check if balance is below threshold
    const currentBalance = user.credits.balance || 0;
    if (currentBalance >= threshold) {
      return { triggered: false, error: "Balance is above threshold" };
    }

    // Check recharge amount
    const rechargeAmount = user.credits.autoRecharge.rechargeAmount || 0;
    if (rechargeAmount < 10) {
      return { triggered: false, error: "Recharge amount must be at least $10" };
    }

    // Prevent rapid recharges (wait at least 5 minutes between recharges)
    const lastRechargeAt = user.credits.autoRecharge.lastRechargeAt;
    if (lastRechargeAt) {
      const timeSinceLastRecharge = Date.now() - new Date(lastRechargeAt).getTime();
      const fiveMinutes = 5 * 60 * 1000;
      if (timeSinceLastRecharge < fiveMinutes) {
        return {
          triggered: false,
          error: "Auto-recharge was recently triggered. Please wait before next recharge.",
        };
      }
    }

    // CHECK FOR PENDING TRANSACTIONS (Prevents double-charging loop)
    // If there is already a pending auto-recharge for this user effectively "processing"
    const pendingPurchase = await CreditPurchase.findOne({
        userId: userId,
        status: "pending",
        "metadata.paymentMethod": "auto_recharge",
        createdAt: { $gt: new Date(Date.now() - 5 * 60 * 1000) } // Created in last 5 mins
    });

    if (pendingPurchase) {
        return {
            triggered: false,
            error: "An auto-recharge transaction is already pending. Please wait.",
        };
    }

    // Get user's active subscription to get Stripe customer ID and agency info
    const subscription = await Subscription.findOne({
      client_id: userId,
      status: { $in: ["active", "trialing"] },
    })
      .populate("agency_id")
      .populate("client_plan_id");

    if (!subscription || !subscription.stripe_customer_id) {
      return {
        triggered: false,
        error: "No active subscription found. Cannot process auto-recharge.",
      };
    }

    // Get agency's connected Stripe account
    const agency = subscription.agency_id;
    if (!agency || !agency.stripeAccountId) {
      return {
        triggered: false,
        error: "Agency Stripe account not connected. Cannot process auto-recharge.",
      };
    }

    // Get conversion rate from the plan based on price_per_minute
    let conversionRate = 1.017; 
    
    const pricePerMinute = subscription.client_plan_id?.addon_credit_pricing?.price_per_minute || 150;
    if (pricePerMinute > 0) {
      conversionRate = 100 / pricePerMinute;
    } else {
      conversionRate = 100 / 150;
    }

    // Check if customer has a default payment method
    let defaultPaymentMethod;
    try {
      const customer = await stripe.customers.retrieve(
        subscription.stripe_customer_id,
        {
          stripeAccount: agency.stripeAccountId,
        }
      );

      if (!customer.invoice_settings?.default_payment_method) {
        return {
          triggered: false,
          error: "No default payment method found. Cannot process auto-recharge.",
        };
      }

      defaultPaymentMethod = customer.invoice_settings.default_payment_method;
    } catch (error) {
      console.error("Error checking customer for auto-recharge:", error);
      return {
        triggered: false,
        error: "Unable to verify payment method for auto-recharge.",
      };
    }

    // Calculate credits using conversion rate from plan
    const creditsPurchased = rechargeAmount * conversionRate;

    try {
      // Create PaymentIntent with saved card using agency's connected account
      const paymentIntent = await stripe.paymentIntents.create(
        {
          amount: Math.round(rechargeAmount * 100), // Convert to cents
          currency: "usd",
          customer: subscription.stripe_customer_id,
          payment_method: defaultPaymentMethod,
          confirm: true,
          off_session: true,
          metadata: {
            userId: userId,
            purchaseType: "auto_recharge",
            credits: creditsPurchased.toString(),
            threshold: threshold.toString(),
          },
        },
        {
          stripeAccount: agency.stripeAccountId,
        }
      );

      // Create credit purchase record
      const creditPurchase = new CreditPurchase({
        userId: userId,
        dollarAmount: rechargeAmount,
        creditsPurchased: creditsPurchased,
        conversionRate: conversionRate,
        stripePaymentIntentId: paymentIntent.id,
        stripeCustomerId: subscription.stripe_customer_id,
        status: "pending",
        metadata: {
          paymentMethod: "auto_recharge",
          notes: `Auto-recharge triggered at ${currentBalance.toFixed(2)} minutes (threshold: ${threshold} minutes)`,
        },
      });

      await creditPurchase.save();

      // Payment is already confirmed, check the status
      if (paymentIntent.status === "succeeded") {
        // Idempotency Check: ONE-TIME ATOMIC UPDATE
        const processedPurchase = await CreditPurchase.findOneAndUpdate(
          { _id: creditPurchase._id, creditsApplied: false },
          {
            status: "succeeded",
            creditsApplied: true,
            processedAt: new Date(),
            $set: {
               "metadata.paymentMethod": paymentIntent.payment_method_types?.[0] || "card",
               "metadata.receiptUrl": paymentIntent.latest_charge
                  ? `https://dashboard.stripe.com/payments/${paymentIntent.latest_charge}`
                  : undefined
            }
          },
          { new: true }
        );

        if (processedPurchase) {
          // Payment successful - apply credits (only if we won the race)
          await applyCreditsToUser(userId, creditsPurchased);

          // Update last recharge timestamp
          await User.findByIdAndUpdate(userId, {
            "credits.autoRecharge.lastRechargeAt": new Date()
          });
        }
        
        // Note: if processedPurchase is null, it means someone else processed it? 
        // Unlikely for internal triggers, but good for consistency. 
        // Or if creditsApplied somehow got set to true before.

        // Reassign phone numbers asynchronously (don't wait for it)
        setImmediate(async () => {
          try {
            console.log(
              `Reassigning phone numbers for client ${userId} after auto-recharge (async)`
            );
            await PhoneNumberService.reassignAllPhoneNumbers(
              userId,
              "auto_recharge",
              userId
            );
          } catch (reassignmentError) {
            console.error(
              "Error reassigning phone numbers after auto-recharge (async):",
              reassignmentError
            );
          }
        });

        console.log(
          `Auto-recharge successful for user ${userId}: Charged $${rechargeAmount}, added ${creditsPurchased.toFixed(2)} minutes`
        );

        return {
          triggered: true,
          amount: rechargeAmount,
          creditsAdded: creditsPurchased,
        };
      } else {
        // Payment failed
        creditPurchase.markAsFailed("Payment confirmation failed");
        await creditPurchase.save();

        return {
          triggered: false,
          error: "Payment failed during auto-recharge",
        };
      }
    } catch (error) {
      console.error("Auto-recharge payment error:", {
        error: error.message,
        type: error.type,
        code: error.code,
        userId,
      });

      return {
        triggered: false,
        error: `Auto-recharge payment failed: ${error.message}`,
      };
    }
  } catch (error) {
    console.error("Error triggering auto-recharge:", error);
    return {
      triggered: false,
      error: error.message || "Unknown error during auto-recharge",
    };
  }
};

module.exports = {
  purchaseCredits,
  getCreditBalance,
  getPurchaseHistory,
  calculateCredits,
  handleSuccessfulPayment,
  applyCreditsToUser,
  useCredits,
  getAutoRechargeSettings,
  updateAutoRechargeSettings,
  triggerAutoRecharge,
};
