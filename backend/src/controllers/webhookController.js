/**
 * Webhook Controller
 * Handles incoming webhooks from various services including Stripe.
 */

const fs = require("fs");
const Stripe = require("stripe");
const StripeConnectService = require("../services/stripe/stripeConnectService");
const Subscription = require("../models/Subscription");
const PhoneNumber = require("../models/phoneNumber");
const User = require("../models/user");
const Agent = require("../models/agent");
const UsageService = require("../services/usageService");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const PhoneNumberService = require("../services/phoneNumberService");
const CreditPurchaseController = require("./creditPurchaseController");
const ClientUsage = require("../models/ClientUsage");
const { createGhlClient } = require("../config/ghlClient");
const CallLog = require("../models/callLog");
const StructuredOutput = require("../models/structuredOutput");

const { triggerAdminWebhook } = require("../services/webhookService");
const AgencyPlan = require("../models/AgencyPlan");
const ClientPlan = require("../models/ClientPlan");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

class WebhookController {
  /**
   * Handles Stripe webhooks.
   * POST /api/webhooks/stripe
   */
  static handleStripeWebhook = catchAsync(async (req, res) => {
    console.log("Stripe webhook received");
    const sig = req.headers["stripe-signature"];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!endpointSecret) {
      throw new AppError("Stripe webhook secret not configured", 500);
    }

    let event;

    try {
      // Verify the webhook signature
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } catch (err) {
      console.error("Webhook signature verification failed:", err.message);
      throw new AppError(
        `Webhook signature verification failed: ${err.message}`,
        400
      );
    }

    console.log(`Received Stripe webhook: ${event.type}`);

    try {
      // Handle the event
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object;
          const planType = session.metadata.plan_type;

          // Always extract the connected account ID from metadata
          const stripeAccountId = session.metadata.stripe_account_id;
          if (!stripeAccountId) {
            throw new AppError(
              "Missing stripe_account_id in session metadata",
              400
            );
          }

          // Handle credit purchase payment
          if (planType === "credit_purchase") {
            const purchaseId = session.metadata.purchase_id;

            if (purchaseId) {
              await CreditPurchaseController.handleSuccessfulPayment(
                purchaseId,
                {
                  sessionId: session.id,
                  paymentIntentId: session.payment_intent,
                  stripeAccountId,
                }
              );
            }
          } else {
            // Handle subscription payments
            const stripeSub = await stripe.subscriptions.retrieve(
              session.subscription,
              {
                stripeAccount: stripeAccountId,
              }
            );

            // Create subscription record based on plan type
            if (planType === "agency_plan") {
              await Subscription.create({
                stripe_subscription_id: stripeSub.id,
                stripe_customer_id: stripeSub.customer,
                stripe_account_id: session.metadata.stripe_account_id,
                status: stripeSub.status,
                client_id: session.metadata.subscriber_id, // agency user
                agency_id: session.metadata.admin_id, // admin user
                agency_plan_id: session.metadata.agency_plan_id,
                client_plan_id: null,
                plan_type: "agency_plan",
                current_period_end: stripeSub.current_period_end
                  ? new Date(stripeSub.current_period_end * 1000)
                  : undefined,
                trial_end: stripeSub.trial_end
                  ? new Date(stripeSub.trial_end * 1000)
                  : undefined,
              });

              // Unblock the agency access
              await User.findByIdAndUpdate(session.metadata.subscriber_id, {
                "agencyAccessControl.isBlocked": false,
                "agencyAccessControl.unblockedAt": new Date(),
              });

              console.log(
                `Agency ${session.metadata.subscriber_id} has been unblocked due to new subscription`
              );

              // Reassign phone numbers to all clients under this agency
              console.log(
                `Agency plan purchased for agency ${session.metadata.subscriber_id}, reassigning phone numbers to all clients`
              );

              // Find all active clients under this agency
              const clients = await User.find({
                agencyId: session.metadata.subscriber_id, // agency user ID
                role: "client",
                isActive: true,
              });

              console.log(
                `Found ${clients.length} active clients under agency ${session.metadata.subscriber_id}`
              );

              // Reassign phone numbers to each client in the background
              (async () => {
                let successCount = 0;
                let failureCount = 0;

                for (const client of clients) {
                  try {
                    await WebhookController.reassignPhoneNumbersOnNewSubscription(
                      client._id
                    );
                    console.log(
                      `Successfully reassigned phone numbers for client ${client._id}`
                    );
                    successCount++;
                  } catch (error) {
                    console.error(
                      `Failed to reassign phone numbers for client ${client._id}:`,
                      error
                    );
                    failureCount++;
                  }
                }

                console.log(
                  `Agency subscription phone number reassignment completed: ${successCount} successful, ${failureCount} failed`
                );
              })().catch((err) =>
                console.error("Background agency phone reassignment error:", err)
              );

              // Trigger webhook for subscription created
              const user = await User.findById(session.metadata.subscriber_id);
              if (user) {
                // Get plan details for webhook
                let planName = "Agency Plan";
                let planAmount = session.amount_total;
                let planCurrency = session.currency;

                try {
                  const plan = await AgencyPlan.findById(session.metadata.agency_plan_id);
                  if (plan) {
                     planName = plan.name;
                     // Note: We use session amount as it's the actual charged amount
                  }
                } catch (e) {
                  console.error("Failed to fetch plan details for webhook:", e);
                }

                triggerAdminWebhook("subscription.created", user, {
                  subscriptionId: stripeSub.id,
                  status: stripeSub.status,
                  planId: session.metadata.agency_plan_id,
                  planName: planName,
                  amount: planAmount,
                  currency: planCurrency,
                  currentPeriodEnd: stripeSub.current_period_end
                    ? new Date(stripeSub.current_period_end * 1000).toISOString()
                    : null,
                  cancelAtPeriodEnd: stripeSub.cancel_at_period_end
                }).catch(err => console.error("Failed to trigger subscription.created webhook:", err));
              }
            } else if (planType === "client_plan") {
              const newSubscription = await Subscription.create({
                stripe_subscription_id: stripeSub.id,
                stripe_customer_id: stripeSub.customer,
                stripe_account_id: session.metadata.stripe_account_id,
                status: stripeSub.status,
                client_id: session.metadata.subscriber_id, // client user
                agency_id: session.metadata.agency_id, // agency user
                client_plan_id: session.metadata.client_plan_id,
                agency_plan_id: null,
                plan_type: "client_plan",
                current_period_end: stripeSub.current_period_end
                  ? new Date(stripeSub.current_period_end * 1000)
                  : undefined,
                trial_end: stripeSub.trial_end
                  ? new Date(stripeSub.trial_end * 1000)
                  : undefined,
              });

              // Reassign phone numbers that were previously assigned to this client in background
              WebhookController.reassignPhoneNumbersOnNewSubscription(
                session.metadata.subscriber_id
              )
                .then(() =>
                  console.log("Background client phone reassignment finished")
                )
                .catch((err) =>
                  console.error("Background client phone reassignment error:", err)
                );

              // Reset monthly minutes usage to 0 for new subscription
              await WebhookController.resetMonthlyUsageForClient(
                session.metadata.subscriber_id
              );
            }
          }
          break;
        }
        case "customer.subscription.updated": {
          const sub = event.data.object;

          console.log("sub", sub);
          const update = {
            status: sub.status,
          };

          // Handle current_period_end - use cancel_at if subscription is scheduled for cancellation
          if (sub.current_period_end) {
            update.current_period_end = new Date(sub.current_period_end * 1000);
          } else if (sub.cancel_at_period_end && sub.cancel_at) {
            // For end-of-period cancellations, use cancel_at as the period end
            update.current_period_end = new Date(sub.cancel_at * 1000);
          } else {
            update.current_period_end = undefined;
          }

          if (sub.trial_end) {
            update.trial_end = new Date(sub.trial_end * 1000);
          } else {
            update.trial_end = undefined;
          }

          // Handle cancellation fields
          if (typeof sub.cancel_at_period_end === "boolean") {
            update.cancel_at_period_end = sub.cancel_at_period_end;
          }

          if (sub.canceled_at) {
            update.canceled_at = new Date(sub.canceled_at * 1000); // When cancellation was requested
          }

          if (sub.cancel_at) {
            update.cancellation_effective_date = new Date(sub.cancel_at * 1000); // When cancellation takes effect
          }

          const updatedSubscription = await Subscription.findOneAndUpdate(
            { stripe_subscription_id: sub.id },
            update,
            { new: true }
          );

          // If this is a plan change (not cancellation), handle based on plan type
          if (updatedSubscription && !sub.cancel_at_period_end) {
            // Trigger webhook for subscription updated (Agency Only)
            if (updatedSubscription.plan_type === "agency_plan") {
              const user = await User.findById(updatedSubscription.client_id);
              if (user) {
                // Get plan details
                let planName = "Agency Plan";
                let planAmount = 0;
                let planCurrency = "usd";

                if (sub.items && sub.items.data && sub.items.data[0]) {
                   const priceItem = sub.items.data[0];
                   planAmount = priceItem.price.unit_amount;
                   planCurrency = priceItem.price.currency;
                   // Try to get nickname or fetch plan from local DB
                   planName = priceItem.price.nickname || "Agency Plan";
                }

                triggerAdminWebhook("subscription.updated", user, {
                  subscriptionId: updatedSubscription.stripe_subscription_id,
                  status: updatedSubscription.status,
                  planId: updatedSubscription.agency_plan_id,
                  planName,
                  amount: planAmount,
                  currency: planCurrency,
                  currentPeriodEnd: updatedSubscription.current_period_end 
                    ? updatedSubscription.current_period_end.toISOString() 
                    : null,
                  cancelAtPeriodEnd: updatedSubscription.cancel_at_period_end
                }).catch(err => console.error("Failed to trigger subscription.updated webhook:", err));
              }

              // Handle agency plan changes
              console.log(
                `Agency plan changed for agency ${updatedSubscription.client_id}, reassigning phone numbers to all clients`
              );

              // Find all active clients under this agency
              const clients = await User.find({
                agencyId: updatedSubscription.client_id, // agency user ID
                role: "client",
                isActive: true,
              });

              console.log(
                `Found ${clients.length} active clients under agency ${updatedSubscription.client_id}`
              );

              // Reassign phone numbers to each client in the background
              (async () => {
                let successCount = 0;
                let failureCount = 0;

                for (const client of clients) {
                  try {
                    await WebhookController.reassignPhoneNumbersOnPlanChange(
                      client._id
                    );
                    console.log(
                      `Successfully reassigned phone numbers for client ${client._id}`
                    );
                    successCount++;
                  } catch (error) {
                    console.error(
                      `Failed to reassign phone numbers for client ${client._id}:`,
                      error
                    );
                    failureCount++;
                  }
                }

                console.log(
                  `Agency plan change phone number reassignment completed: ${successCount} successful, ${failureCount} failed`
                );
              })().catch((err) =>
                console.error(
                  "Background agency plan change reassignment error:",
                  err
                )
              );
            } else if (updatedSubscription.plan_type === "client_plan") {
              // Handle client plan changes
              await WebhookController.resetMonthlyUsageForClient(
                updatedSubscription.client_id
              );

              // Reassign phone numbers that were previously assigned to this client in background
              WebhookController.reassignPhoneNumbersOnPlanChange(
                updatedSubscription.client_id
              )
                .then(() =>
                  console.log(
                    "Background client plan change reassignment finished"
                  )
                )
                .catch((err) =>
                  console.error(
                    "Background client plan change reassignment error:",
                    err
                  )
                );
            }
          }
          break;
        }
        case "customer.subscription.deleted": {
          const delSub = event.data.object;
          console.log("delSub", delSub);

          // Find the subscription to get the client ID
          const subscription = await Subscription.findOne({
            stripe_subscription_id: delSub.id,
          });

          if (subscription) {
            // Update subscription status
            await Subscription.findByIdAndUpdate(subscription._id, {
              status: "canceled",
              cancel_at_period_end: false, // Clear this field
              cancellation_effective_date: null, // Clear this field
              current_period_end: null, // Clear this field
            });

            // Trigger webhook for subscription canceled (Agency Only)
            if (subscription.plan_type === "agency_plan") {
               const user = await User.findById(subscription.client_id);
               if (user) {
                 // Get plan details from items if available in event
                 let planName = "Agency Plan";
                 let planAmount = 0;
                 let planCurrency = "usd";
                 
                 if (delSub.items && delSub.items.data && delSub.items.data[0]) {
                    const priceItem = delSub.items.data[0];
                    planAmount = priceItem.price.unit_amount;
                    planCurrency = priceItem.price.currency;
                    planName = priceItem.price.nickname || "Agency Plan";
                 }

                 triggerAdminWebhook("subscription.canceled", user, {
                    subscriptionId: subscription.stripe_subscription_id,
                    status: "canceled",
                    planId: subscription.agency_plan_id,
                    planName,
                    amount: planAmount,
                    currency: planCurrency,
                    currentPeriodEnd: null,
                    cancelAtPeriodEnd: false
                 }).catch(err => console.error("Failed to trigger subscription.canceled webhook:", err));
               }
            }

            // Handle phone number unassignment based on plan type
            if (subscription.plan_type === "agency_plan") {
              // For agency plan cancellation, unassign phone numbers from all clients under that agency
              console.log(
                `Agency plan cancelled for agency ${subscription.client_id}, unassigning phone numbers from all clients`
              );

              // Block the agency access
              await User.findByIdAndUpdate(subscription.client_id, {
                "agencyAccessControl.isBlocked": true,
                "agencyAccessControl.blockedAt": new Date(),
                "agencyAccessControl.blockedReason": "subscription_cancelled",
              });

              console.log(
                `Agency ${subscription.client_id} has been blocked due to subscription cancellation`
              );

              // Find all active clients under this agency
              const clients = await User.find({
                agencyId: subscription.client_id, // agency user ID
                role: "client",
                isActive: true,
              });

              console.log(
                `Found ${clients.length} active clients under agency ${subscription.client_id}`
              );

              // Unassign phone numbers from each client in the background
              (async () => {
                let successCount = 0;
                let failureCount = 0;

                for (const client of clients) {
                  try {
                    await WebhookController.unassignAllPhoneNumbersOnCancellation(
                      client._id
                    );
                    console.log(
                      `Successfully unassigned phone numbers for client ${client._id}`
                    );
                    successCount++;
                  } catch (error) {
                    console.error(
                      `Failed to unassign phone numbers for client ${client._id}:`,
                      error
                    );
                    failureCount++;
                  }
                }

                console.log(
                  `Agency cancellation phone number unassignment completed: ${successCount} successful, ${failureCount} failed`
                );
              })().catch((err) =>
                console.error("Background agency phone cleanup error:", err)
              );
            } else {
              // For client plan cancellation, unassign phone numbers from that specific client
              console.log(
                `Client plan cancelled for client ${subscription.client_id}, unassigning phone numbers`
              );
              WebhookController.unassignAllPhoneNumbersOnCancellation(
                subscription.client_id
              )
                .then(() =>
                  console.log("Background client phone cleanup finished")
                )
                .catch((err) =>
                  console.error("Background client phone cleanup error:", err)
                );
            }
          }
          break;
        }
        case "invoice.payment_succeeded": {
          const invoice = event.data.object;
          // Optional: handle successful renewal actions
          break;
        }
        case "invoice.payment_failed": {
          const invFail = event.data.object;
          
          const subscription = await Subscription.findOneAndUpdate(
            { stripe_subscription_id: invFail.subscription },
            { status: "past_due" }
          );

          // Trigger webhook for payment failed (Agency Only)
          if (subscription && subscription.plan_type === "agency_plan") {
             const user = await User.findById(subscription.client_id);
             if (user) {
               triggerAdminWebhook("payment.failed", user, {
                  subscriptionId: subscription.stripe_subscription_id,
                  status: "past_due",
                  planId: subscription.agency_plan_id,
                  planName: "Agency Plan", // Fallback
                  amount: invFail.amount_due,
                  currency: invFail.currency,
                  currentPeriodEnd: subscription.current_period_end 
                    ? subscription.current_period_end.toISOString() 
                    : null,
                  cancelAtPeriodEnd: false,
                  invoiceUrl: invFail.hosted_invoice_url
               }).catch(err => console.error("Failed to trigger payment.failed webhook:", err));
             }
          }
          break;
        }
        case "invoice.upcoming": {
          const upcoming = event.data.object;
          // Optional: notify client of upcoming renewal
          break;
        }
        default:
          await StripeConnectService.handleWebhook(event);
      }

      // Return a response to acknowledge receipt of the event
      res.json({ received: true });
    } catch (err) {
      console.error("Error processing webhook:", err);
      throw new AppError("Error processing webhook", 500);
    }
  });

  /**
   * Handles Stripe Connect webhooks (for connected accounts).
   * POST /api/webhooks/stripe-connect
   */
  static handleStripeConnectWebhook = catchAsync(async (req, res) => {
    const sig = req.headers["stripe-signature"];
    const endpointSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;

    if (!endpointSecret) {
      throw new AppError("Stripe Connect webhook secret not configured", 500);
    }

    let event;

    try {
      // Verify the webhook signature
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } catch (err) {
      console.error(
        "Connect webhook signature verification failed:",
        err.message
      );
      throw new AppError(
        `Connect webhook signature verification failed: ${err.message}`,
        400
      );
    }

    console.log(`Received Stripe Connect webhook: ${event.type}`);

    try {
      // Handle Connect-specific events
      switch (event.type) {
        case "account.updated":
        case "account.application.deauthorized":
          await StripeConnectService.handleWebhook(event);
          break;
        default:
          console.log(`Unhandled Connect webhook event type: ${event.type}`);
      }

      // Return a response to acknowledge receipt of the event
      res.json({ received: true });
    } catch (err) {
      console.error("Error processing Connect webhook:", err);
      throw new AppError("Error processing Connect webhook", 500);
    }
  });

  /**
   * Test webhook endpoint for development.
   * POST /api/webhooks/test
   */
  static testWebhook = catchAsync(async (req, res) => {
    if (process.env.NODE_ENV === "production") {
      throw new AppError("Test webhook not available in production", 403);
    }

    console.log("Test webhook received:", req.body);

    res.json({
      message: "Test webhook received successfully",
      body: req.body,
      headers: req.headers,
    });
  });

  /**
   * Handle VAPI agent webhooks (end-of-call-report).
   * POST /api/webhooks/vapi-agents
   */
  static handleVapiAgentWebhook = catchAsync(async (req, res) => {
    const body = req.body;

    console.log("VAPI webhook received:", body);

    // Check if this is an end-of-call-report
    if (body?.message?.type !== "end-of-call-report") {
      return res.status(200).json({ success: true });
    }

    try {
      const assistantId = body.message.assistant?.id;
      const minutes = Math.ceil(body.message.durationMinutes || 0);

      console.log(
        `Call ended for assistant ${assistantId}, duration: ${minutes} minutes`
      );

      // Track usage using the UsageService (now includes credit usage)
      const usageResult = await UsageService.trackCallMinutes(
        assistantId,
        minutes
      );

      console.log("Usage tracking result:", {
        clientId: usageResult.clientId,
        monthlyMinutesUsed: usageResult.monthlyMinutesUsed,
        creditsUsed: usageResult.creditsUsed,
        remainingMinutes: usageResult.remainingMinutes,
        clientCreditsBalance: usageResult.clientCreditsBalance,
      });

      // Check if usage limits are exceeded and enforce if necessary
      let enforcementResult = null;
      let limitStatus = null;

      if (usageResult.success && usageResult.clientId) {
        const limitCheck = await UsageService.checkUsageLimits(
          usageResult.clientId,
          assistantId
        );

        limitStatus = {
          isExceeded: limitCheck.isExceeded,
          monthlyExceeded: limitCheck.monthlyExceeded,
          creditBalance: limitCheck.creditBalance,
          message: limitCheck.message,
        };

        console.log("Usage limit check result:", limitStatus);

        if (limitCheck.isExceeded) {
          console.log(
            `Usage limit exceeded for client ${usageResult.clientId}, enforcing restrictions`
          );

          // Handle usage limit exceeded by unassigning phone numbers
          enforcementResult = await UsageService.handleUsageLimitExceeded(
            usageResult.clientId,
            assistantId
          );

          console.log("Usage limit enforcement result:", enforcementResult);
        } else if (limitCheck.monthlyExceeded && limitCheck.creditBalance > 0) {
          console.log(
            `Monthly limit exceeded but credits available (${limitCheck.creditBalance} credits) - calls can continue`
          );
        }

        // Save call log to database
        console.log("\n[VAPI Webhook] Attempting to save call log...");
        console.log("[VAPI Webhook] Client ID from usage result:", usageResult.clientId);
        console.log("[VAPI Webhook] Message structure:", {
          hasMessage: !!body.message,
          hasCall: !!body.message?.call,
          hasAssistant: !!body.message?.assistant,
          callId: body.message?.call?.id || body.message?.id,
          assistantId: body.message?.assistant?.id,
        });
        
        try {
          await WebhookController.saveVapiCallLog(
            body.message,
            usageResult.clientId
          );
          console.log("[VAPI Webhook] ✅ Call log save attempt completed");
        } catch (callLogError) {
          console.error("[VAPI Webhook] ❌ Failed to save VAPI call log:", callLogError);
          console.error("[VAPI Webhook] Error details:", {
            message: callLogError.message,
            stack: callLogError.stack,
          });
          // Don't fail the webhook if call log save fails
        }

        // Sync structured outputs to GHL
        try {
          await WebhookController.syncVapiStructuredOutputsWithGhl(
            body.message,
            usageResult.clientId
          );
        } catch (syncError) {
          console.error("Failed to sync VAPI structured outputs to GHL:", syncError);
          // Don't fail the webhook if GHL sync fails
        }
      }

      res.status(200).json({
        received: true,
        success: true,
        assistantId,
        minutes,
        usageResult,
        limitStatus,
        enforcementResult,
        message: enforcementResult
          ? "Usage tracked and limits enforced"
          : limitStatus?.monthlyExceeded && limitStatus?.creditBalance > 0
          ? "Usage tracked - monthly limit exceeded but credits available"
          : "Usage tracked successfully",
      });
    } catch (err) {
      console.error("Error in VAPI webhook handler:", err);

      // Return error but don't fail the webhook (VAPI will retry)
      res.status(200).json({
        received: true,
        success: false,
        error: err.message,
        message: "Usage tracking failed, will retry",
      });
    }
  });

  /**
   * Reassign phone numbers to their previous agents when a client buys a new subscription
   */
  static async reassignPhoneNumbersOnNewSubscription(clientId) {
    try {
      console.log(
        `Reassigning phone numbers for client ${clientId} after new subscription`
      );

      // Use the unified PhoneNumberService method
      const result = await PhoneNumberService.reassignAllPhoneNumbers(
        clientId,
        "new_subscription"
      );

      console.log(
        `Phone number reassignment completed for client ${clientId}: ${result.successfulReassignments} successful, ${result.failedReassignments} failed`
      );

      return result;
    } catch (error) {
      console.error(
        `Error in reassignPhoneNumbersOnNewSubscription for client ${clientId}:`,
        error
      );
      return {
        success: false,
        error: error.message || "Unknown error occurred",
      };
    }
  }

  static async reassignPhoneNumbersOnPlanChange(clientId) {
    try {
      console.log(
        `Reassigning phone numbers for client ${clientId} after plan change`
      );

      // Use the unified PhoneNumberService method
      const result = await PhoneNumberService.reassignAllPhoneNumbers(
        clientId,
        "plan_change"
      );

      console.log(
        `Phone number reassignment completed for client ${clientId}: ${result.successfulReassignments} successful, ${result.failedReassignments} failed`
      );

      return result;
    } catch (error) {
      console.error(
        `Error in reassignPhoneNumbersOnPlanChange for client ${clientId}:`,
        error
      );
      return {
        success: false,
        error: error.message || "Unknown error occurred",
      };
    }
  }

  /**
   * Unassign all phone numbers for a client when their subscription is cancelled
   * This preserves the assignment history for future reassignment
   */
  static async unassignAllPhoneNumbersOnCancellation(clientId) {
    try {
      console.log(
        `Unassigning all phone numbers for client ${clientId} due to subscription cancellation`
      );

      // Use PhoneNumberService for bulk unassignment
      const result = await PhoneNumberService.unassignAllPhoneNumbers(
        clientId,
        "subscription_cancelled"
      );

      console.log(
        `Phone number unassignment completed for client ${clientId}: ${result.successfulUnassignments} successful, ${result.failedUnassignments} failed`
      );

      return result;
    } catch (error) {
      console.error(
        `Error in unassignAllPhoneNumbersOnCancellation for client ${clientId}:`,
        error
      );
      return {
        success: false,
        error: error.message || "Unknown error occurred",
      };
    }
  }

  /**
   * Reset monthly minutes usage to 0 for a client and update plan limits
   * Called when client gets new subscription or changes plan
   */
  static async resetMonthlyUsageForClient(clientId) {
    try {
      console.log(`Resetting monthly usage for client ${clientId}`);

      const currentBillingPeriod = ClientUsage.getCurrentBillingPeriod();

      // Get the client's current subscription to update plan limits
      const subscription = await Subscription.findOne({
        client_id: clientId,
        status: "active",
      }).populate("client_plan_id");

      // Find the current usage record for this client
      const usageRecord = await ClientUsage.findOne({
        client_id: clientId,
        billing_period: currentBillingPeriod,
      });

      if (usageRecord) {
        // Reset monthly usage to 0
        usageRecord.resetMonthlyUsage();

        // Update plan limits if subscription exists
        if (subscription?.client_plan_id) {
          const newMonthlyLimit =
            subscription.client_plan_id.limits.monthly_minutes || 0;
          usageRecord.updatePlanLimits(
            subscription.client_plan_id._id,
            newMonthlyLimit
          );
        }

        await usageRecord.save();

        console.log(
          `Successfully reset monthly usage and updated plan limits for client ${clientId} in period ${currentBillingPeriod}`
        );

        return {
          success: true,
          message: "Monthly usage reset and plan limits updated successfully",
          clientId,
          billingPeriod: currentBillingPeriod,
          newPlanId: subscription?.client_plan_id?._id,
          newMonthlyLimit:
            subscription?.client_plan_id?.limits?.monthly_minutes,
        };
      } else {
        console.log(
          `No usage record found for client ${clientId} in period ${currentBillingPeriod}`
        );

        return {
          success: true,
          message: "No usage record found to reset",
          clientId,
          billingPeriod: currentBillingPeriod,
        };
      }
    } catch (error) {
      console.error(
        `Error resetting monthly usage for client ${clientId}:`,
        error
      );

      return {
        success: false,
        error: error.message || "Unknown error occurred",
        clientId,
      };
    }
  }

  /**
   * Handle Retell agent webhooks (call events).
   * POST /api/webhooks/retell-agents
   */
  static handleRetellAgentWebhook = catchAsync(async (req, res) => {
    const body = req.body;
    const { event, call: callData } = body;
    // Use the helper function directly as it is defined in this file scope
    const isTestCall = detectTestCall(callData);

    console.log(`\n📞 [RETELL WEBHOOK] Event: ${event}`);
    console.log(`📊 Event: ${event}`);
    console.log(`📞 Agent ID: ${callData.agent_id || "N/A"}`);
    console.log(`📞 Call ID: ${callData.call_id || "N/A"}`);
    console.log(`📞 Call Data: ${JSON.stringify(body, null, 2)}`);

    // Step 1: Forward ALL events to user's custom webhook (if configured)
    const agentId = callData.agent_id;
    let forwardedToUser = false;

    if (agentId) {
      try {
        const agent = await Agent.findOne({ agentId, provider: "retell" });

        if (agent && agent.webhookUrl) {
          console.log(
            `🔄 Forwarding ${event} to user webhook: ${agent.webhookUrl}`
          );

          // Forward asynchronously (don't block Retell response)
          const axios = require("axios");
          axios
            .post(agent.webhookUrl, body, {
              headers: {
                "Content-Type": "application/json",
                "X-Retell-Event": event,
                "X-Retell-Agent-Id": agentId,
                "X-Retell-Call-Id": callData.call_id,
                "X-Forwarded-From": "Retell-Proxy",
              },
              timeout: 5000,
            })
            .then(() => {
              console.log(`   ✅ Forwarded successfully`);
            })
            .catch((err) => {
              console.error(`   ❌ Forward failed:`, err.message);
            });

          forwardedToUser = true;
        }
      } catch (err) {
        console.error("❌ Error during user webhook forward:", err.message);
      }
    }

    // Step 2: Detect test calls and skip billing (ENABLED FOR TESTING)
    // isTestCall is already declared at the top of the function
    if (isTestCall && event !== "call_ended" && event !== "call_analyzed") {
      console.log("🧪 TEST CALL DETECTED - Skipping billing");
      console.log(`   Agent Name: "${callData.agent_name}"`);
      console.log(`   Call Type: ${callData.call_type}`);
      console.log(
        `   Call Successful: ${callData.call_analysis?.call_successful}`
      );
      console.log("✅ ===== RETELL WEBHOOK END =====\n");
      return res.status(200).json({
        received: true,
        event,
        isTestCall: true,
        forwardedToUser,
        message: "Test call detected - billing skipped",
      });
    }

    // For test calls on call_ended, skip billing but still save call logs
    if (isTestCall && event === "call_ended") {
      console.log(
        "🧪 TEST CALL DETECTED - Skipping billing but saving call log"
      );
      console.log(`   Agent Name: "${callData.agent_name}"`);
      console.log(`   Call Type: ${callData.call_type}`);
      console.log(`   Event: ${event}`);

      // Get clientId for call log saving (skip billing)
      let clientId = null;
      try {
        const agent = await Agent.findOne({
          agentId: callData.agent_id,
          provider: "retell",
        }).populate("createdBy");

        if (agent && agent.createdBy) {
          clientId = agent.createdBy._id;
          console.log(`📝 [TEST CALL] Got clientId from agent: ${clientId}`);
        }
      } catch (agentError) {
        console.error(
          `❌ [TEST CALL] Failed to get clientId:`,
          agentError.message
        );
      }

      // Save call log even for test calls (only on call_ended)
      if (clientId) {
        try {
          console.log(`📝 [TEST CALL] Saving call log...`);
          await WebhookController.saveRetellCallLog(callData, clientId);
          console.log(`✅ [TEST CALL] Call log saved successfully`);
        } catch (callLogError) {
          console.error(
            `❌ [TEST CALL] Failed to save call log:`,
            callLogError.message
          );
        }
      } else {
        console.warn(`⚠️  [TEST CALL] Cannot save call log - no clientId`);
      }

      console.log("✅ ===== RETELL WEBHOOK END (TEST CALL) =====\n");
      return res.status(200).json({
        received: true,
        event,
        isTestCall: true,
        forwardedToUser,
        message: "Test call detected - billing skipped, call log saved",
      });
    }

    // Skip post-call analysis for test calls (web calls from Retell dashboard)
    if (isTestCall && event === "call_analyzed") {
      console.log("🧪 TEST CALL DETECTED - Skipping post-call analysis");
      console.log(`   Agent Name: "${callData.agent_name}"`);
      console.log(`   Call Type: ${callData.call_type}`);
      console.log(`   Event: ${event}`);
      console.log("✅ ===== RETELL WEBHOOK END (TEST CALL) =====\n");
      return res.status(200).json({
        received: true,
        event,
        isTestCall: true,
        forwardedToUser,
        message: "Test call detected - post-call analysis skipped",
      });
    }

    // Step 3: Ignore call_started events for billing
    if (event === "call_started") {
      console.log("ℹ️  Ignoring call_started (no billing needed)");
      console.log("✅ ===== RETELL WEBHOOK END =====\n");
      return res.status(200).json({
        received: true,
        event,
        isTestCall: false,
        forwardedToUser,
        message: "Call started event received and forwarded to user",
      });
    }

    // Step 4: Process call_ended for billing and call log saving
    if (event === "call_ended") {
      console.log(`💰 Processing ${event} (Logging only - Billing moved to call_analyzed)...`);
      /*
      // Extract call duration
      const durationMs = callData.duration_ms || 0;
      // ... (Rest of billing logic commented out to prevent double billing)
      */
      console.log("ℹ️  Billing and Logging delegated to call_analyzed event");

      // Save call log to database ONLY on call_ended (not on call_analyzed)
      // UPDATED: User requested to rely ONLY on call_analyzed since it contains all data.
      // We will skip saving here and let call_analyzed handle everything.
      if (event === "call_ended") {
        console.log(
          "ℹ️  [CALL LOG] Skipping save on call_ended (relying on call_analyzed)"
        );
      }

      console.log("✅ ===== RETELL WEBHOOK END =====\n");
      return res.status(200).json({
        received: true,
        event,
        isTestCall: false,
        agentId: callData.agent_id,
        callId: callData.call_id,
        durationMs,
        billingMinutes: minutes,
        forwardedToUser,
        message: `${event} event processed`,
      });
    }

    // Step 5: Process call_analyzed for GHL sync only (no billing, no call log update)
    if (event === "call_analyzed") {
      console.log(`📊 Processing ${event} for GHL sync only...`);

      // Sync post-call analysis to GHL
      try {
        console.log(
          "\n📊 ===== CALL_ANALYZED EVENT - POST-CALL ANALYSIS =====\n"
        );
        console.log("📊 [1] Full Webhook Payload:");
        console.log(JSON.stringify(body, null, 2));

        console.log("\n📊 [2] Call Data Summary:");
        console.log(`   - Agent ID: ${callData.agent_id}`);
        console.log(`   - Call ID: ${callData.call_id}`);
        console.log(`   - Call Type: ${callData.call_type}`);
        console.log(`   - Call Status: ${callData.call_status}`);
        console.log(`   - Duration: ${callData.duration_ms}ms`);

        console.log("\n📊 [3] Post-Call Analysis Data Locations:");
        console.log(
          "   - call.post_call_analysis_data:",
          JSON.stringify(callData?.post_call_analysis_data, null, 2)
        );
        console.log(
          "   - call.postCallAnalysisData:",
          JSON.stringify(callData?.postCallAnalysisData, null, 2)
        );
        console.log(
          "   - call.call_analysis:",
          JSON.stringify(callData?.call_analysis, null, 2)
        );
        console.log(
          "   - call.analysis:",
          JSON.stringify(callData?.analysis, null, 2)
        );

        console.log("\n📊 [4] Extracted Post-Call Values:");
        const extractedValues =
          WebhookController.extractRetellPostCallValues(body);
        console.log(JSON.stringify(extractedValues, null, 2));

        console.log("\n📊 [5] Billing & Call Log Saving...");
        try {
          // Extract call duration for billing
          const durationMs = callData.duration_ms || 0;
          const minutes = Math.ceil(durationMs / 60000);

          console.log("💳 Implementing billing logic...");

          // Track call minutes (same as VAPI)
          const usageResult = await UsageService.trackCallMinutes(
            callData.agent_id,
            minutes
          );

          console.log("📊 Usage Tracking Result:");
          console.log(`   - Client ID: ${usageResult.clientId}`);
          console.log(`   - Agent ID: ${usageResult.agentId}`);
          console.log(`   - Minutes Used: ${usageResult.minutesUsed}`);
          console.log(`   - Credits Deducted: ${usageResult.creditsDeducted}`);
          console.log(`   - Remaining Credits: ${usageResult.remainingCredits}`);

          // Resolve clientId
          let clientId = null;
          if (usageResult.clientId) {
            clientId = usageResult.clientId;
            console.log(
              `📝 [CALL LOG] Using clientId from usage result: ${clientId}`
            );
          } else {
             // Fallback: Agent lookup
             const agentId = callData.agent_id;
             if (agentId) {
                const agent = await Agent.findOne({
                  agentId,
                  provider: "retell",
                }).populate("createdBy");
                if (agent && agent.createdBy) {
                  clientId = agent.createdBy._id;
                  console.log(
                    `📝 [CALL LOG] Got clientId from agent lookup: ${clientId}`
                  );
                }
             }
          }

          if (clientId) {
            // Check usage limits
            const limitCheck = await UsageService.checkUsageLimits(
              clientId,
              callData.agent_id
            );

            if (limitCheck.isExceeded) {
              console.log("⚠️  Usage limit exceeded!");
              console.log(`   - Monthly Limit: ${limitCheck.monthlyLimit}`);
              console.log(`   - Monthly Used: ${limitCheck.monthlyUsed}`);
              console.log(`   - Remaining: ${limitCheck.remaining}`);

              await UsageService.handleUsageLimitExceeded(
                clientId,
                callData.agent_id
              );
              console.log("🛑 Usage limit enforcement applied");
            } else {
              console.log("✅ Usage within limits");
            }

            // Save Call Log
            await WebhookController.saveRetellCallLog(callData, clientId);
            console.log(`✅ [CALL LOG] Retell analysis data and billing saved to DB`);
          } else {
            console.warn(
              `⚠️  [CALL LOG] Could not save analysis/billing - missing clientId`
            );
          }
        } catch (error) {
          console.error(`❌ [Billing/Log] Failed:`, error);
        }

        console.log("\n📊 [6] Starting GHL Sync...\n");
        await WebhookController.syncRetellPostCallAnalysisWithGhl(body);
        console.log("\n✅ [7] GHL Sync Completed Successfully\n");
      } catch (ghlSyncError) {
        console.error(
          "\n❌ [ERROR] Failed to sync post-call analysis with GHL:"
        );
        console.error("   Message:", ghlSyncError.message);
        console.error("   Stack:", ghlSyncError.stack);
        console.error(
          "   Full Error:",
          JSON.stringify(
            ghlSyncError,
            Object.getOwnPropertyNames(ghlSyncError),
            2
          )
        );
        console.log("\n");
      }

      console.log("✅ ===== RETELL WEBHOOK END =====\n");
      return res.status(200).json({
        received: true,
        event,
        isTestCall: false,
        agentId: callData.agent_id,
        callId: callData.call_id,
        forwardedToUser,
        message: `${event} event processed - post-call analysis only`,
      });
    }

    // Unknown event - just acknowledge
    console.log(`⚠️  Unknown event type: ${event} - ignoring`);
    console.log("✅ ===== RETELL WEBHOOK END =====\n");
    return res.status(200).json({
      received: true,
      event,
      forwardedToUser,
      message: "Unknown event received",
    });
  });

  static async syncRetellPostCallAnalysisWithGhl(payload) {
    const callData = payload?.call || payload || {};
    const agentId =
      callData?.agent_id ||
      callData?.agentId ||
      payload?.message?.assistant?.id ||
      payload?.assistant_id;

    console.log("[Retell][GHL] ===== Sync Start =====");
    console.log("[Retell][GHL] Incoming payload:", JSON.stringify(payload));
    console.log("[Retell][GHL] Resolved agentId:", agentId);

    if (!agentId) {
      console.log("[Retell][GHL] Skipping sync - missing agentId");
      return;
    }

    const agent = await Agent.findOne({ agentId, provider: "retell" }).populate(
      "createdBy"
    );

    console.log("[Retell][GHL] Loaded agent from DB:", agent?._id);

    if (!agent) {
      console.log(
        `[Retell][GHL] Skipping sync - agent ${agentId} not found in database`
      );
      return;
    }

    const variablesConfig = Array.isArray(agent.postCallAnalysis)
      ? agent.postCallAnalysis
      : [];

    console.log(
      `[Retell][GHL] Agent has ${variablesConfig.length} post-call variables`
    );

    if (!variablesConfig.length) {
      console.log(
        `[Retell][GHL] Agent ${agentId} has no postCallAnalysis configuration`
      );
      return;
    }

    const analysisValues =
      WebhookController.extractRetellPostCallValues(payload);

    console.log(
      "\n🔄 [POST-CALL ANALYSIS][GHL] ===== Extracting Values for GHL Sync ====="
    );
    console.log(
      "[Retell][GHL] Extracted analysis values:",
      JSON.stringify(analysisValues, null, 2)
    );
    console.log(
      `[Retell][GHL] Analysis values count: ${
        Object.keys(analysisValues).length
      }`
    );
    console.log(
      `[Retell][GHL] Analysis value keys: ${
        Object.keys(analysisValues).join(", ") || "NONE"
      }`
    );

    if (!Object.keys(analysisValues).length) {
      console.log(
        `⚠️  [POST-CALL ANALYSIS][GHL] No post-call analysis values found for agent ${agentId}`
      );
      console.log(
        `⚠️  [POST-CALL ANALYSIS][GHL] Skipping GHL sync - no data to sync`
      );
      return;
    }

    console.log(
      `✅ [POST-CALL ANALYSIS][GHL] Found ${
        Object.keys(analysisValues).length
      } values to sync to GHL`
    );

    const locationId =
      agent.createdBy?.locationId ||
      agent.createdBy?.clientSettings?.locationId;

    console.log("[Retell][GHL] Resolved locationId:", locationId);

    if (!locationId) {
      console.warn(
        `[Retell][GHL] Skipping sync - missing locationId for user ${agent.createdBy?._id}`
      );
      return;
    }

    const phoneNumber = WebhookController.extractRetellPhoneNumber(callData);
    const contactEmail =
      WebhookController.extractRetellContactEmail(callData) ||
      payload?.contact?.email;
    const contactName =
      WebhookController.extractRetellContactName(callData) ||
      payload?.contact?.name;

    console.log("[Retell][GHL] Extracted identifiers:");
    console.log("   - Phone:", phoneNumber || "null");
    console.log("   - Email:", contactEmail || "null");
    console.log("   - Name:", contactName || "null");
    console.log("   - Call Type:", callData?.call_type || "unknown");

    // For web calls (test calls), phone number might not be available
    // Use email or name as identifier, or skip if none available
    if (!phoneNumber && !contactEmail && !contactName) {
      console.warn(
        `[Retell][GHL] Skipping sync - missing phone/email/name for call ${
          callData?.call_id || "unknown"
        } (call_type: ${callData?.call_type || "unknown"})`
      );
      return;
    }

    let ghlClient;
    try {
      ghlClient = await createGhlClient(locationId);
      console.log("[Retell][GHL] Created GHL client for location:", locationId);
    } catch (err) {
      console.error(
        `[Retell][GHL] Unable to create GHL client for location ${locationId}:`,
        err.message
      );
      throw err;
    }

    const customFieldCache = new Map();
    const updatedVariables = [];
    const customFieldEntries = [];
    let missingFlagChanged = false;

    for (const variable of variablesConfig) {
      console.log(`\n[Retell][GHL] Processing variable "${variable?.name}"`);
      const variableData =
        typeof variable?.toObject === "function"
          ? variable.toObject()
          : { ...variable };

      console.log("[Retell][GHL] Variable config:", variableData);

      const previousMissing =
        variableData.missingonGHL ?? variableData.missingOnGHL ?? null;

      console.log("[Retell][GHL] Previous missing flag:", previousMissing);

      const hasAnalysisValue = Object.prototype.hasOwnProperty.call(
        analysisValues,
        variableData.name
      );
      const value = hasAnalysisValue
        ? analysisValues[variableData.name]
        : undefined;

      console.log("[Retell][GHL] Has analysis value:", hasAnalysisValue);
      console.log("[Retell][GHL] Raw analysis value:", value);

      if (value === undefined || value === null) {
        updatedVariables.push(variableData);
        console.log(
          "[Retell][GHL] Skipping variable – no value provided in webhook"
        );
        continue;
      }

      const fieldRef =
        WebhookController.extractGhlFieldReference(variableData) || {};
      const fieldIdentifier = WebhookController.resolveGhlFieldIdentifier(
        fieldRef,
        variableData
      );

      console.log("[Retell][GHL] Field reference:", fieldRef);
      console.log("[Retell][GHL] Resolved field identifier:", fieldIdentifier);

      let fieldDefinition = null;

      if (fieldIdentifier) {
        fieldDefinition = await WebhookController.fetchGhlCustomFieldById(
          ghlClient,
          locationId,
          fieldIdentifier,
          customFieldCache
        );
        console.log(
          "[Retell][GHL] Field definition from GHL:",
          fieldDefinition || "<missing>"
        );
      }

      const isMissing = Boolean(fieldIdentifier) && !fieldDefinition;

      console.log("[Retell][GHL] Field missing on GHL:", isMissing);

      if (previousMissing !== isMissing) {
        missingFlagChanged = true;
        console.log(
          "[Retell][GHL] Missing flag changed from",
          previousMissing,
          "to",
          isMissing
        );
      }

      variableData.missingonGHL = isMissing;
      variableData.missingOnGHL = isMissing;

      if (!isMissing && fieldIdentifier) {
        const variableName = variableData?.name || "unknown";
        console.log(`\n   📝 [VARIABLE: ${variableName}] Processing value:`);
        console.log(
          `      - Raw Value: ${JSON.stringify(value)} (type: ${typeof value})`
        );
        console.log(`      - Variable Type: ${variableData?.type}`);
        console.log(
          `      - Variable Config:`,
          JSON.stringify(variableData, null, 2)
        );
        console.log(
          `      - Field Definition:`,
          JSON.stringify(fieldDefinition, null, 2)
        );
        console.log(
          `      - Field Data Type: ${fieldDefinition?.dataType || "unknown"}`
        );
        console.log(
          `      - Field Options: ${JSON.stringify(
            fieldDefinition?.options || []
          )}`
        );

        const formattedValue = WebhookController.normalizeRetellAnalysisValue(
          value,
          variableData,
          fieldDefinition
        );

        console.log(
          `      - Formatted Value: ${JSON.stringify(
            formattedValue
          )} (type: ${typeof formattedValue}, isArray: ${Array.isArray(
            formattedValue
          )})`
        );
        console.log(`      - Field ID: ${fieldIdentifier}`);

        if (formattedValue !== undefined) {
          customFieldEntries.push({
            id: fieldIdentifier,
            value: formattedValue,
          });
          console.log(
            `*[Retell][GHL] Queued field ${fieldIdentifier} for contact update`
          );
        } else {
          console.warn(
            `[Retell][GHL] Skipping custom field value for ${fieldIdentifier} due to incompatible format`
          );
        }
      }

      updatedVariables.push(variableData);
    }

    if (missingFlagChanged) {
      agent.postCallAnalysis = updatedVariables;
      agent.markModified("postCallAnalysis");
      await agent.save();
      console.log(
        `[Retell][GHL] Updated missing field markers for agent ${agentId}`
      );
    } else {
      console.log("[Retell][GHL] No missing flag changes detected");
    }

    if (!customFieldEntries.length) {
      console.log(
        `[Retell][GHL] No custom field values to sync for agent ${agentId}`
      );
      console.log("[Retell][GHL] ===== Sync End (nothing to upsert) =====");
      return;
    }

    const contactPayload = {
      locationId,
      customFields: customFieldEntries,
    };

    // Add phone, email, or name as identifier (at least one is required for GHL upsert)
    // Priority: phone > email > name
    if (phoneNumber) {
      contactPayload.phone = phoneNumber;
      console.log("[Retell][GHL] Using phone as identifier:", phoneNumber);
    } else if (contactEmail) {
      contactPayload.email = contactEmail;
      console.log(
        "[Retell][GHL] Using email as identifier (no phone):",
        contactEmail
      );
    } else if (contactName) {
      contactPayload.name = contactName;
      console.log(
        "[Retell][GHL] Using name as identifier (no phone/email):",
        contactName
      );
    }

    // Add additional identifiers if available (helps with matching)
    if (contactName && !contactPayload.name) {
      contactPayload.name = contactName;
    }
    if (contactEmail && !contactPayload.email) {
      contactPayload.email = contactEmail;
    }

    console.log(
      "[Retell][GHL] Final contact payload:",
      JSON.stringify(contactPayload, null, 2)
    );

    console.log(
      "\n🔄 [POST-CALL ANALYSIS][GHL] ===== Starting GHL Contact Upsert ====="
    );
    console.log(`🔄 [POST-CALL ANALYSIS][GHL] Location ID: ${locationId}`);
    console.log(`🔄 [POST-CALL ANALYSIS][GHL] Agent ID: ${agentId}`);
    console.log(
      `🔄 [POST-CALL ANALYSIS][GHL] Custom Fields to Sync: ${customFieldEntries.length}`
    );
    console.log(
      `🔄 [POST-CALL ANALYSIS][GHL] Contact Payload:`,
      JSON.stringify(contactPayload, null, 2)
    );

    try {
      const ghlResponse = await ghlClient.post(
        "/contacts/upsert",
        contactPayload,
        {
          headers: { Version: "2021-04-15" },
        }
      );

      console.log(
        "\n✅ [POST-CALL ANALYSIS][GHL] ===== GHL Sync SUCCESS ====="
      );
      console.log(
        `✅ [POST-CALL ANALYSIS][GHL] Contact upserted for location ${locationId} (agent ${agentId})`
      );
      console.log(
        `✅ [POST-CALL ANALYSIS][GHL] GHL Response Status: ${
          ghlResponse?.status || "N/A"
        }`
      );
      console.log(
        `✅ [POST-CALL ANALYSIS][GHL] GHL Response Data:`,
        JSON.stringify(ghlResponse?.data || {}, null, 2)
      );
      console.log(
        `✅ [POST-CALL ANALYSIS][GHL] Successfully synced ${customFieldEntries.length} custom field(s) to GHL`
      );
      console.log(
        `✅ [POST-CALL ANALYSIS][GHL] Synced Fields: ${customFieldEntries
          .map((f) => f.id)
          .join(", ")}`
      );
      console.log(
        `✅ [POST-CALL ANALYSIS][GHL] ===== GHL Sync Complete =====\n`
      );
    } catch (err) {
      console.error(
        "\n❌ [POST-CALL ANALYSIS][GHL] ===== GHL Sync FAILED ====="
      );
      console.error(`❌ [POST-CALL ANALYSIS][GHL] Location ID: ${locationId}`);
      console.error(`❌ [POST-CALL ANALYSIS][GHL] Agent ID: ${agentId}`);
      console.error(
        `❌ [POST-CALL ANALYSIS][GHL] Error Message: ${err.message}`
      );
      console.error(
        `❌ [POST-CALL ANALYSIS][GHL] Error Status: ${
          err.response?.status || "N/A"
        }`
      );
      console.error(
        `❌ [POST-CALL ANALYSIS][GHL] Error Response Data:`,
        JSON.stringify(err.response?.data || {}, null, 2)
      );
      console.error(
        `❌ [POST-CALL ANALYSIS][GHL] Failed to sync ${customFieldEntries.length} custom field(s) to GHL`
      );
      console.error(
        `❌ [POST-CALL ANALYSIS][GHL] Failed Fields: ${customFieldEntries
          .map((f) => f.id)
          .join(", ")}`
      );
      console.error(`❌ [POST-CALL ANALYSIS][GHL] Error Stack:`, err.stack);
      console.error(
        `❌ [POST-CALL ANALYSIS][GHL] ===== GHL Sync Failed =====\n`
      );
      throw err;
    }
  }

  /**
   * Sync VAPI Structured Outputs to GoHighLevel
   * Extracts structured output data from VAPI webhook and syncs to GHL contacts
   */
  static async syncVapiStructuredOutputsWithGhl(message, clientId) {
    const assistantId = message?.assistant?.id;

    console.log("[VAPI][GHL] ===== Sync Start =====");
    console.log("[VAPI][GHL] Resolved assistantId:", assistantId);

    if (!assistantId) {
      console.log("[VAPI][GHL] Skipping sync - missing assistantId");
      return;
    }

    // Extract structured outputs from webhook
    // VAPI provides structured outputs in artifact.structuredOutputs
    const structuredOutputsData =
      message?.artifact?.structuredOutputs || message?.analysis?.structuredData || {};

    console.log(
      "[VAPI][GHL] Structured outputs data:",
      JSON.stringify(structuredOutputsData, null, 2)
    );

    if (!structuredOutputsData || Object.keys(structuredOutputsData).length === 0) {
      console.log(
        "[VAPI][GHL] No structured outputs data found in webhook - skipping sync"
      );
      return;
    }

    // Find agent
    const agent = await Agent.findOne({
      agentId: assistantId,
      provider: "vapi",
    }).populate("createdBy");

    if (!agent || agent.createdBy._id.toString() !== clientId.toString()) {
      console.log(
        `[VAPI][GHL] Skipping sync - agent ${assistantId} not found or not owned by client ${clientId}`
      );
      return;
    }

    // Find structured output definitions linked to this assistant
    const structuredOutputs = await StructuredOutput.find({
      assistantIds: assistantId,
      createdBy: clientId,
      provider: "vapi",
    });

    console.log(
      `[VAPI][GHL] Found ${structuredOutputs.length} structured output definition(s) linked to assistant`
    );

    if (structuredOutputs.length === 0) {
      console.log(
        `[VAPI][GHL] No structured output definitions found for assistant ${assistantId} - skipping sync`
      );
      return;
    }

    // Extract phone, email, name from VAPI webhook
    const customerPhoneNumber =
      message?.customer?.number ||
      message?.participants?.customer?.phoneNumber ||
      message?.customerPhoneNumber ||
      null;
    const assistantPhoneNumber =
      message?.phoneNumber?.number ||
      message?.participants?.assistant?.phoneNumber ||
      message?.assistantPhoneNumber ||
      null;
    const phoneNumber = customerPhoneNumber || assistantPhoneNumber;

    // Extract contact identifiers from structured outputs
    // VAPI structured outputs format: { "structuredOutputId": { "name": "...", "result": { ... } } }
    let contactName = null;
    let contactEmail = null;
    
    // Search through all structured output results for name/email
    for (const [key, value] of Object.entries(structuredOutputsData)) {
      if (value && typeof value === "object") {
        // Check if this entry has a "result" property (actual extracted data)
        const result = value.result || value;
        if (result && typeof result === "object") {
          // Look for name fields in the result
          if (!contactName && (result.name || result.customer_name || result.customerName)) {
            contactName = result.name || result.customer_name || result.customerName;
          }
          // Look for email fields in the result
          if (!contactEmail && (result.email || result.customer_email || result.customerEmail)) {
            contactEmail = result.email || result.customer_email || result.customerEmail;
          }
        }
      }
    }
    
    // Fallback to message data if not found in structured outputs
    if (!contactName) {
      contactName = message?.customer?.name || null;
    }
    if (!contactEmail) {
      contactEmail = message?.customer?.email || null;
    }

    console.log("[VAPI][GHL] Extracted identifiers:");
    console.log("   - Phone:", phoneNumber || "null");
    console.log("   - Email:", contactEmail || "null");
    console.log("   - Name:", contactName || "null");

    if (!phoneNumber && !contactEmail && !contactName) {
      console.warn(
        `[VAPI][GHL] Skipping sync - missing phone/email/name for call ${
          message?.call?.id || "unknown"
        }`
      );
      return;
    }

    const locationId =
      agent.createdBy?.locationId ||
      agent.createdBy?.clientSettings?.locationId;

    if (!locationId) {
      console.warn(
        `[VAPI][GHL] Skipping sync - missing locationId for user ${agent.createdBy?._id}`
      );
      return;
    }

    let ghlClient;
    try {
      ghlClient = await createGhlClient(locationId);
      console.log("[VAPI][GHL] Created GHL client for location:", locationId);
    } catch (err) {
      console.error(
        `[VAPI][GHL] Unable to create GHL client for location ${locationId}:`,
        err.message
      );
      throw err;
    }

    const customFieldCache = new Map();
    const customFieldEntries = [];

    // Process each structured output definition
    for (const structuredOutput of structuredOutputs) {
      console.log(
        `\n[VAPI][GHL] Processing structured output: ${structuredOutput.name}`
      );

      // Get the actual data for this structured output
      // VAPI format: { "structuredOutputId": { "name": "...", "result": { ... } } }
      const structuredOutputEntry = 
        structuredOutputsData[structuredOutput.vapiStructuredOutputId] ||
        structuredOutputsData[structuredOutput.name] ||
        null;

      if (!structuredOutputEntry || typeof structuredOutputEntry !== "object") {
        console.log(
          `[VAPI][GHL] No entry found for structured output ${structuredOutput.name} (ID: ${structuredOutput.vapiStructuredOutputId})`
        );
        continue;
      }

        // Extract the actual result data (the extracted values are in the "result" property)
      // VAPI can return different formats:
      // Format 1: { "structuredOutputId": { "name": "...", "result": { "property": "value" } } }
      // Format 2: { "structuredOutputId": { "property": "value" } } (flat structure)
      // Format 3: { "structuredOutputId": "value" } (simple string/number)
      let structuredData;
      if (structuredOutputEntry.result && typeof structuredOutputEntry.result === "object") {
        // Format 1: Has "result" property with nested data
        structuredData = structuredOutputEntry.result;
      } else if (typeof structuredOutputEntry === "object" && !Array.isArray(structuredOutputEntry)) {
        // Format 2: Flat object structure (no "result" wrapper)
        // Exclude metadata fields like "name" that might be at top level
        const { name, id, ...dataWithoutMetadata } = structuredOutputEntry;
        structuredData = Object.keys(dataWithoutMetadata).length > 0 ? dataWithoutMetadata : structuredOutputEntry;
      } else {
        // Format 3: Simple value (string/number) or other types
        structuredData = structuredOutputEntry;
      }

      console.log(
        `[VAPI][GHL] Structured output entry for ${structuredOutput.name}:`,
        JSON.stringify(structuredOutputEntry, null, 2)
      );
      console.log(
        `[VAPI][GHL] Extracted structured data (result):`,
        JSON.stringify(structuredData, null, 2)
      );

      if (!structuredData || typeof structuredData !== "object") {
        console.log(
          `[VAPI][GHL] No valid result data found for structured output ${structuredOutput.name}`
        );
        continue;
      }

      // Process GHL field mappings
      for (const mapping of structuredOutput.ghlFieldMappings || []) {
        const propertyName = mapping.propertyName;
        const value = structuredData[propertyName];

        if (value === undefined || value === null) {
          console.log(
            `[VAPI][GHL] Skipping ${propertyName} - no value in structured data`
          );
          continue;
        }

        const fieldIdentifier =
          mapping.ghlCustomField?.id || mapping.ghlCustomField?.fieldKey;

        if (!fieldIdentifier) {
          console.warn(
            `[VAPI][GHL] Skipping ${propertyName} - no GHL field identifier`
          );
          continue;
        }

        // Fetch field definition from GHL to validate
        let fieldDefinition = null;
        try {
          fieldDefinition = await WebhookController.fetchGhlCustomFieldById(
            ghlClient,
            locationId,
            fieldIdentifier,
            customFieldCache
          );
        } catch (err) {
          console.warn(
            `[VAPI][GHL] Failed to fetch GHL field ${fieldIdentifier}:`,
            err.message
          );
        }

        // Format value based on field type
        let formattedValue = value;
        if (fieldDefinition) {
          formattedValue = WebhookController.normalizeRetellAnalysisValue(
            value,
            { type: typeof value },
            fieldDefinition
          );
        }

        if (formattedValue !== undefined && formattedValue !== null) {
          customFieldEntries.push({
            id: fieldIdentifier,
            value: formattedValue,
          });
          console.log(
            `[VAPI][GHL] Queued field ${fieldIdentifier} (${propertyName}) for contact update:`,
            formattedValue
          );
        }
      }
    }

    if (!customFieldEntries.length) {
      console.log(
        `[VAPI][GHL] No custom field values to sync for assistant ${assistantId}`
      );
      console.log("[VAPI][GHL] ===== Sync End (nothing to upsert) =====");
      return;
    }

    // Build contact payload
    const contactPayload = {
      locationId,
      customFields: customFieldEntries,
    };

    // Add identifiers (priority: phone > email > name)
    if (phoneNumber) {
      contactPayload.phone = phoneNumber;
      console.log("[VAPI][GHL] Using phone as identifier:", phoneNumber);
    } else if (contactEmail) {
      contactPayload.email = contactEmail;
      console.log(
        "[VAPI][GHL] Using email as identifier (no phone):",
        contactEmail
      );
    } else if (contactName) {
      contactPayload.name = contactName;
      console.log(
        "[VAPI][GHL] Using name as identifier (no phone/email):",
        contactName
      );
    }

    // Add additional identifiers if available
    if (contactName && !contactPayload.name) {
      contactPayload.name = contactName;
    }
    if (contactEmail && !contactPayload.email) {
      contactPayload.email = contactEmail;
    }

    console.log(
      "[VAPI][GHL] Final contact payload:",
      JSON.stringify(contactPayload, null, 2)
    );

    try {
      const ghlResponse = await ghlClient.post("/contacts/upsert", contactPayload, {
        headers: { Version: "2021-04-15" },
      });

      console.log("\n✅ [VAPI][GHL] ===== GHL Sync SUCCESS =====");
      console.log(
        `✅ [VAPI][GHL] Contact upserted for location ${locationId} (assistant ${assistantId})`
      );
      console.log(
        `✅ [VAPI][GHL] Successfully synced ${customFieldEntries.length} custom field(s) to GHL`
      );
      console.log("[VAPI][GHL] ===== GHL Sync Complete =====\n");
    } catch (err) {
      console.error("\n❌ [VAPI][GHL] ===== GHL Sync FAILED =====");
      console.error(`❌ [VAPI][GHL] Error:`, err.message);
      console.error(
        `❌ [VAPI][GHL] Response:`,
        JSON.stringify(err.response?.data || {}, null, 2)
      );
      console.error("[VAPI][GHL] ===== GHL Sync Failed =====\n");
      throw err;
    }
  }

  static extractRetellPostCallValues(payload) {
    const target = {};
    const candidates = [
      payload?.call?.post_call_analysis_data,
      payload?.call?.postCallAnalysisData,
      payload?.post_call_analysis_data,
      payload?.postCallAnalysisData,
      payload?.message?.post_call_analysis_data,
      payload?.message?.postCallAnalysisData,
      payload?.call?.call_analysis,
      payload?.call?.analysis,
    ];

    console.log(
      "🔍 [POST-CALL ANALYSIS] Checking candidates for analysis data:"
    );
    candidates.forEach((candidate, index) => {
      if (candidate) {
        console.log(
          `🔍 [POST-CALL ANALYSIS] Candidate ${index} found:`,
          JSON.stringify(candidate, null, 2)
        );
      }
    });

    for (const candidate of candidates) {
      WebhookController.populateAnalysisMap(target, candidate);
    }

    console.log(
      "🔍 [POST-CALL ANALYSIS] Extracted values:",
      JSON.stringify(target, null, 2)
    );
    return target;
  }

  static populateAnalysisMap(target, candidate) {
    if (!candidate) {
      return;
    }

    console.log(
      "🔍 [POST-CALL ANALYSIS] Processing candidate:",
      JSON.stringify(candidate, null, 2)
    );

    const variablesArray = Array.isArray(candidate)
      ? candidate
      : Array.isArray(candidate?.variables)
      ? candidate.variables
      : Array.isArray(candidate?.data)
      ? candidate.data
      : null;

    if (variablesArray) {
      console.log(
        `🔍 [POST-CALL ANALYSIS] Found variables array with ${variablesArray.length} entries`
      );
      for (const entry of variablesArray) {
        const name =
          entry?.name ||
          entry?.variable ||
          entry?.key ||
          entry?.field ||
          entry?.label;
        if (!name) {
          console.log(
            "🔍 [POST-CALL ANALYSIS] Skipping entry - no name found:",
            entry
          );
          continue;
        }

        const value =
          entry?.value ??
          entry?.string_value ??
          entry?.number_value ??
          entry?.boolean_value ??
          entry?.enum_value ??
          entry?.text ??
          entry?.content ??
          entry?.answer;

        console.log(
          `🔍 [POST-CALL ANALYSIS] Extracted: ${name} = ${value} (type: ${typeof value})`
        );

        if (value !== undefined) {
          target[name] = value;
        }
      }
      return;
    }

    if (typeof candidate === "object") {
      console.log(
        "🔍 [POST-CALL ANALYSIS] Processing as object, keys:",
        Object.keys(candidate)
      );
      Object.entries(candidate).forEach(([key, value]) => {
        if (key === "variables" || key === "data") {
          WebhookController.populateAnalysisMap(target, value);
          return;
        }

        // Flatten nested objects (e.g., custom_analysis_data)
        if (
          value !== undefined &&
          value !== null &&
          typeof value === "object" &&
          !Array.isArray(value)
        ) {
          // Recursively flatten nested objects
          console.log(
            `🔍 [POST-CALL ANALYSIS] Flattening nested object: ${key}`
          );
          Object.entries(value).forEach(([nestedKey, nestedValue]) => {
            if (nestedValue !== undefined && nestedValue !== null) {
              // Handle deeply nested objects recursively
              if (
                typeof nestedValue === "object" &&
                !Array.isArray(nestedValue)
              ) {
                console.log(
                  `🔍 [POST-CALL ANALYSIS] Recursively flattening nested object: ${key}.${nestedKey}`
                );
                WebhookController.populateAnalysisMap(target, nestedValue);
              } else {
                const extractedNestedValue = nestedValue?.value ?? nestedValue;
                // Use nested key directly (e.g., custom_analysis_data.gender -> gender)
                const finalKey = nestedKey;
                console.log(
                  `🔍 [POST-CALL ANALYSIS] Extracted from nested object: ${finalKey} = ${extractedNestedValue} (type: ${typeof extractedNestedValue})`
                );
                // Only set if not already set (parent level takes precedence)
                if (!target.hasOwnProperty(finalKey)) {
                  target[finalKey] = extractedNestedValue;
                } else {
                  console.log(
                    `🔍 [POST-CALL ANALYSIS] Skipping ${finalKey} - already exists with value: ${target[finalKey]}`
                  );
                }
              }
            }
          });
          return;
        }

        if (value !== undefined && value !== null) {
          const extractedValue = value?.value ?? value;
          console.log(
            `🔍 [POST-CALL ANALYSIS] Extracted from object: ${key} = ${extractedValue}`
          );
          target[key] = extractedValue;
        }
      });
    }
  }

  static extractRetellPhoneNumber(callData) {
    // Skip web_call (test calls) - they don't have real phone numbers
    if (callData?.call_type === "web_call") {
      return null;
    }

    // Determine call direction to get customer's phone number
    // For inbound: customer calls us, so from_number = customer
    // For outbound: we call customer, so to_number = customer
    const callType = callData?.call_type;
    const direction = callData?.direction;

    // Check both call_type and direction fields (Retell uses both)
    const isInbound =
      callType === "inbound" ||
      callType === "inbound_call" ||
      direction === "inbound";
    const isOutbound =
      callType === "outbound" ||
      callType === "outbound_call" ||
      direction === "outbound";

    // Priority order based on call direction
    let candidates = [];

    if (isInbound) {
      // Inbound: customer is calling, so from_number = customer's number
      candidates = [
        callData?.from_number,
        callData?.from,
        callData?.caller_number,
        callData?.caller,
        callData?.customer_number,
        callData?.customer_phone_number,
        callData?.customer_phone,
        callData?.contact_phone,
        callData?.contact?.phone,
        callData?.contact?.phoneNumber,
        callData?.customer?.phone,
        callData?.customer?.phone_number,
      ];
    } else if (isOutbound) {
      // Outbound: we're calling customer, so to_number = customer's number
      candidates = [
        callData?.to_number,
        callData?.to,
        callData?.to_phone,
        callData?.callee_number,
        callData?.callee,
        callData?.customer_number,
        callData?.customer_phone_number,
        callData?.customer_phone,
        callData?.contact_phone,
        callData?.contact?.phone,
        callData?.contact?.phoneNumber,
        callData?.customer?.phone,
        callData?.customer?.phone_number,
      ];
    } else {
      // Unknown call type: try both directions as fallback
      candidates = [
        callData?.customer_number,
        callData?.customer_phone_number,
        callData?.customer_phone,
        callData?.to_number,
        callData?.to,
        callData?.to_phone,
        callData?.from_number,
        callData?.from,
        callData?.callee_number,
        callData?.callee,
        callData?.caller_number,
        callData?.caller,
        callData?.contact_phone,
        callData?.contact?.phone,
        callData?.contact?.phoneNumber,
        callData?.customer?.phone,
        callData?.customer?.phone_number,
        callData?.metadata?.phone,
        callData?.metadata?.phone_number,
      ];
    }

    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) {
        return candidate.trim();
      }
    }

    return null;
  }

  static extractRetellContactName(callData) {
    const candidates = [
      callData?.customer_name,
      callData?.customer?.name,
      callData?.contact_name,
      callData?.contact?.name,
      callData?.metadata?.contact_name,
      callData?.caller_name,
      callData?.callee_name,
    ];

    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) {
        return candidate.trim();
      }
    }

    return null;
  }

  static extractRetellContactEmail(callData) {
    const candidates = [
      callData?.customer_email,
      callData?.customer?.email,
      callData?.contact_email,
      callData?.contact?.email,
      callData?.metadata?.contact_email,
    ];

    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) {
        return candidate.trim();
      }
    }

    return null;
  }

  static extractGhlFieldReference(variable) {
    if (!variable || typeof variable !== "object") return null;

    const directId =
      variable.ghlCustomFieldId ||
      variable.customFieldId ||
      variable.ghlFieldId ||
      variable.fieldId ||
      variable.custom_field_id;
    const directKey =
      variable.ghlCustomFieldKey ||
      variable.customFieldKey ||
      variable.fieldKey ||
      variable.ghlFieldKey;
    const directName =
      variable.ghlCustomFieldName ||
      variable.customFieldName ||
      variable.fieldName ||
      variable.ghlFieldName;

    const candidateKeys = [
      "ghlCustomField",
      "ghlField",
      "attachedGhlField",
      "attachedCustomField",
      "customField",
      "ghl",
    ];

    let nested = null;
    for (const key of candidateKeys) {
      if (variable[key]) {
        nested = variable[key];
        break;
      }
    }

    if (nested && typeof nested === "string") {
      return {
        id: nested,
        key: nested,
        name: nested,
      };
    }

    if (nested && typeof nested === "object") {
      return {
        id:
          nested.id ||
          nested._id ||
          nested.customFieldId ||
          nested.fieldId ||
          nested.key ||
          nested.fieldKey ||
          directId,
        key:
          nested.key || nested.fieldKey || nested.id || nested._id || directKey,
        name:
          nested.name ||
          nested.label ||
          nested.displayName ||
          nested.customFieldName ||
          directName,
      };
    }

    return {
      id: directId || null,
      key: directKey || null,
      name: directName || null,
    };
  }

  static resolveGhlFieldIdentifier(fieldRef, variableData) {
    const candidates = [
      fieldRef?.id,
      variableData?.ghlCustomField?.id,
      fieldRef?.key,
      variableData?.ghlCustomField?.fieldKey,
      fieldRef?.customFieldId,
      fieldRef?.fieldId,
      fieldRef?.custom_field_id,
    ];

    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) {
        return candidate.trim();
      }
    }

    return null;
  }

  static async fetchGhlCustomFieldById(ghlClient, locationId, fieldId, cache) {
    if (!fieldId) return null;

    const cacheKey = `${locationId}:${fieldId}`;
    if (cache?.has(cacheKey)) {
      console.log(
        `[Retell][GHL] Cache hit for custom field ${fieldId} in location ${locationId}`
      );
      return cache.get(cacheKey);
    }

    try {
      console.log(
        `[Retell][GHL] Fetching custom field ${fieldId} for location ${locationId}`
      );
      const response = await ghlClient.get(
        `/locations/${encodeURIComponent(
          locationId
        )}/customFields/${encodeURIComponent(fieldId)}`,
        { headers: { Version: "2021-04-15" } }
      );

      const normalized = WebhookController.normalizeGhlCustomFieldResponse(
        response?.data
      );
      console.log(
        `[Retell][GHL] Custom field ${fieldId} fetch succeeded:`,
        normalized ? "found" : "empty response"
      );
      cache?.set(cacheKey, normalized || null);
      return normalized || null;
    } catch (error) {
      const status = error?.response?.status;
      console.warn(
        `[Retell][GHL] Custom field ${fieldId} fetch failed (status ${status}):`,
        error?.response?.data || error.message
      );
      if (status === 404) {
        cache?.set(cacheKey, null);
        return null;
      }

      if (status === 400) {
        const message = error?.response?.data?.message;
        const detail = error?.response?.data?.error;
        const lowerMessage =
          typeof message === "string" ? message.toLowerCase() : "";
        const lowerDetail =
          typeof detail === "string" ? detail.toLowerCase() : "";

        cache?.set(cacheKey, null);
        return null;
      }

      throw error;
    }
  }

  static normalizeGhlCustomFieldResponse(data) {
    if (!data) return null;
    if (data.customField) return data.customField;
    if (data.data?.customField) return data.data.customField;
    if (Array.isArray(data.customFields)) {
      return data.customFields[0] || null;
    }
    return data;
  }

  static normalizeRetellAnalysisValue(value, variableConfig, fieldDefinition) {
    if (value === null || value === undefined) {
      return undefined;
    }

    const resolvedType = WebhookController.resolveGhlDataType(
      variableConfig,
      fieldDefinition
    );
    const variableType = variableConfig?.type;

    switch (resolvedType) {
      case "NUMERICAL":
      case "NUMBER":
      case "NUMERIC":
      case "DECIMAL": {
        const num = Number(value);
        return Number.isFinite(num) ? num : undefined;
      }
      case "MONETORY":
      case "MONETARY":
      case "CURRENCY":
      case "MONEY": {
        // MONETORY field accepts decimal numbers (e.g., 100.5)
        const num = Number(value);
        return Number.isFinite(num) ? num : undefined;
      }
      case "CHECKBOX": {
        // GHL CHECKBOX expects an array of selected option values
        // Example: ["Yes"] or ["No"] based on boolean value
        const boolValue = WebhookController.parseBooleanValue(value);
        if (boolValue !== null) {
          // Get available options from the field definition
          const options = WebhookController.collectGhlOptions(
            variableConfig,
            fieldDefinition
          );

          if (options.length > 0) {
            // Try to match boolean to option values
            // Common patterns: ["Yes", "No"], ["True", "False"], ["1", "0"]
            const optionStrings = options.map((opt) => {
              if (typeof opt === "string") return opt.trim().toLowerCase();
              return String(opt?.value ?? opt?.label ?? opt ?? "")
                .trim()
                .toLowerCase();
            });

            // Find matching option for true/false
            if (boolValue) {
              // For true: look for "yes", "true", "1", "on", or first option
              const trueMatches = [
                "yes",
                "true",
                "1",
                "on",
                "enabled",
                "active",
              ];
              const matchedIndex = optionStrings.findIndex((opt) =>
                trueMatches.includes(opt)
              );
              if (matchedIndex >= 0) {
                const matchedOption = options[matchedIndex];
                return [
                  typeof matchedOption === "string"
                    ? matchedOption
                    : matchedOption?.value ??
                      matchedOption?.label ??
                      String(matchedOption),
                ];
              }
              // If no match, return first option (assumed to be "true" equivalent)
              const firstOption = options[0];
              return [
                typeof firstOption === "string"
                  ? firstOption
                  : firstOption?.value ??
                    firstOption?.label ??
                    String(firstOption),
              ];
            } else {
              // For false: look for "no", "false", "0", "off", or second option
              const falseMatches = [
                "no",
                "false",
                "0",
                "off",
                "disabled",
                "inactive",
              ];
              const matchedIndex = optionStrings.findIndex((opt) =>
                falseMatches.includes(opt)
              );
              if (matchedIndex >= 0) {
                const matchedOption = options[matchedIndex];
                return [
                  typeof matchedOption === "string"
                    ? matchedOption
                    : matchedOption?.value ??
                      matchedOption?.label ??
                      String(matchedOption),
                ];
              }
              // If no match and we have 2+ options, return second option
              if (options.length >= 2) {
                const secondOption = options[1];
                return [
                  typeof secondOption === "string"
                    ? secondOption
                    : secondOption?.value ??
                      secondOption?.label ??
                      String(secondOption),
                ];
              }
              // If only one option, return empty array (nothing selected)
              return [];
            }
          }

          // Fallback: no options defined, use default mapping
          return boolValue ? ["Yes"] : [];
        }

        // If value is already an array, return it (already in correct format)
        if (Array.isArray(value)) {
          return value;
        }

        // If value is a string, try to match it to an option
        if (typeof value === "string" && value.trim()) {
          const options = WebhookController.collectGhlOptions(
            variableConfig,
            fieldDefinition
          );
          const matched = WebhookController.matchGhlOptionValue(
            value,
            variableConfig,
            fieldDefinition
          );
          return matched !== null ? [matched] : [value.trim()];
        }

        return undefined;
      }
      case "BOOLEAN":
      case "YES_NO":
      case "TOGGLE": {
        // Legacy boolean handling (for non-CHECKBOX boolean fields)
        const boolValue = WebhookController.parseBooleanValue(value);
        return boolValue === null ? undefined : boolValue;
      }
      case "SINGLE_OPTIONS":
      case "RADIO":
      case "SELECT":
      case "DROPDOWN": {
        const optionValue = WebhookController.matchGhlOptionValue(
          value,
          variableConfig,
          fieldDefinition
        );
        return optionValue !== null ? optionValue : undefined;
      }
      case "TEXT":
      case "LARGE_TEXT":
      case "EMAIL": {
        // All text-based fields accept string values
        return typeof value === "string" ? value : String(value);
      }
      case "PHONE": {
        // Phone field accepts string (formatted phone number)
        return typeof value === "string" ? value : String(value);
      }
      case "TEXTBOX_LIST": {
        // TEXTBOX_LIST expects an array of strings
        if (Array.isArray(value)) {
          return value.map((v) => String(v));
        }
        if (typeof value === "string") {
          // Split by comma or newline if single string
          return value
            .split(/[,\n]/)
            .map((v) => v.trim())
            .filter(Boolean);
        }
        return [String(value)];
      }
      case "FILE_UPLOAD": {
        // FILE_UPLOAD expects a URL string
        return typeof value === "string" ? value : String(value);
      }
      case "MULTIPLE_OPTIONS":
      case "MULTI_OPTIONS":
      case "MULTI_SELECT":
      case "CHECKLIST": {
        const valuesArray = Array.isArray(value)
          ? value
          : typeof value === "string"
          ? value
              .split(/[,|]/)
              .map((item) => item.trim())
              .filter(Boolean)
          : [value];

        const matched = valuesArray
          .map((item) =>
            WebhookController.matchGhlOptionValue(
              item,
              variableConfig,
              fieldDefinition
            )
          )
          .filter((option) => option !== null);

        return matched.length ? matched : undefined;
      }
      case "DATE":
      case "DATE_ONLY": {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
          return undefined;
        }
        return date.toISOString().split("T")[0];
      }
      case "DATETIME":
      case "DATE_TIME":
      case "DATE_TIME_LOCAL": {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
          return undefined;
        }
        return date.toISOString();
      }
      default: {
        // Fallback based on variable type if field type is unknown
        if (variableType === "number") {
          const num = Number(value);
          return Number.isFinite(num) ? num : undefined;
        }

        if (variableType === "boolean") {
          // For boolean, CHECKBOX expects array format per GHL API
          const boolValue = WebhookController.parseBooleanValue(value);
          if (boolValue !== null) {
            if (resolvedType === "CHECKBOX") {
              // CHECKBOX expects array of selected options per GHL docs
              return boolValue ? ["true"] : [];
            }
            // Legacy boolean handling for non-CHECKBOX fields
            return String(boolValue);
          }
          return undefined;
        }

        // enum/string fallback to string representation
        return typeof value === "string" ? value : String(value);
      }
    }
  }

  static resolveGhlDataType(variableConfig, fieldDefinition) {
    const candidateTypes = [
      fieldDefinition?.dataType,
      fieldDefinition?.type,
      fieldDefinition?.fieldType,
      variableConfig?.ghlCustomField?.dataType,
      WebhookController.mapVariableTypeToGhlDataType(variableConfig?.type),
    ];

    for (const candidate of candidateTypes) {
      if (typeof candidate === "string" && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    }

    return "TEXT";
  }

  static mapVariableTypeToGhlDataType(variableType) {
    // Maps variable type to default GHL data type
    // Note: This is a fallback - the actual type should come from fieldDefinition
    // Based on GHL API: https://marketplace.gohighlevel.com/docs/ghl/custom-fields/create-custom-field
    switch (variableType) {
      case "number":
        return "NUMERICAL"; // GHL uses NUMERICAL (not MONETORY in standard API)
      case "boolean":
        return "CHECKBOX"; // GHL CHECKBOX expects array of option values
      case "enum":
        return "SINGLE_OPTIONS"; // Can also be RADIO, but SINGLE_OPTIONS is default
      case "string":
      default:
        return "TEXT"; // Can also be LARGE_TEXT, EMAIL, PHONE, but TEXT is default
    }
  }

  static parseBooleanValue(value) {
    if (typeof value === "boolean") {
      return value;
    }

    if (typeof value === "number") {
      return value !== 0;
    }

    if (typeof value === "string") {
      const lowered = value.trim().toLowerCase();
      if (["true", "yes", "1", "on"].includes(lowered)) return true;
      if (["false", "no", "0", "off"].includes(lowered)) return false;
    }

    return null;
  }

  static matchGhlOptionValue(value, variableConfig, fieldDefinition) {
    if (value === null || value === undefined) {
      return null;
    }

    const normalized = String(value).trim();
    if (!normalized) {
      return null;
    }

    const lower = normalized.toLowerCase();
    const options = WebhookController.collectGhlOptions(
      variableConfig,
      fieldDefinition
    );

    for (const option of options) {
      if (option == null) continue;

      if (typeof option === "string") {
        if (option.trim().toLowerCase() === lower) {
          return option;
        }
        continue;
      }

      const id = option.id ?? option.key ?? option.value ?? option.optionId;
      const valueText = option.value ?? option.key ?? option.id;
      const label = option.label ?? option.name ?? option.displayName;

      const candidates = [id, valueText, label]
        .filter((candidate) => candidate !== undefined && candidate !== null)
        .map((candidate) => String(candidate).trim().toLowerCase());

      if (candidates.includes(lower)) {
        return valueText ?? id ?? label ?? normalized;
      }
    }

    if (variableConfig?.type === "boolean") {
      const boolValue = WebhookController.parseBooleanValue(value);
      if (boolValue !== null) {
        const boolText = boolValue ? "true" : "false";
        const boolYesNo = boolValue ? "yes" : "no";
        for (const option of options) {
          if (typeof option === "string") {
            const optionLower = option.trim().toLowerCase();
            if (optionLower === boolText || optionLower === boolYesNo) {
              return option;
            }
          } else if (option) {
            const candidates = [
              option.id,
              option.value,
              option.label,
              option.name,
            ]
              .filter(
                (candidate) => candidate !== undefined && candidate !== null
              )
              .map((candidate) => String(candidate).trim().toLowerCase());

            if (
              candidates.includes(boolText) ||
              candidates.includes(boolYesNo)
            ) {
              return option.value ?? option.id ?? option.label ?? option.name;
            }
          }
        }
      }
    }

    return null;
  }

  static collectGhlOptions(variableConfig, fieldDefinition) {
    const options = [];

    // Check fieldDefinition for options (various possible property names)
    if (Array.isArray(fieldDefinition?.options)) {
      options.push(...fieldDefinition.options);
    }
    if (Array.isArray(fieldDefinition?.picklistOptions)) {
      options.push(...fieldDefinition.picklistOptions);
    }
    if (Array.isArray(fieldDefinition?.picklist_options)) {
      options.push(...fieldDefinition.picklist_options);
    }

    // Check variableConfig for options
    if (Array.isArray(variableConfig?.ghlCustomField?.options)) {
      options.push(...variableConfig.ghlCustomField.options);
    }
    if (Array.isArray(variableConfig?.ghlCustomField?.picklistOptions)) {
      options.push(...variableConfig.ghlCustomField.picklistOptions);
    }

    // Check variableConfig choices (for enum types)
    if (Array.isArray(variableConfig?.choices)) {
      options.push(...variableConfig.choices);
    }

    return options;
  }

  /**
   * Save VAPI call log to database
   * @param {Object} message - VAPI webhook message payload
   * @param {string} clientId - Client user ID
   */
  static async saveVapiCallLog(message, clientId) {
    console.log("[VAPI Call Log] ===== Starting call log save =====");
    console.log("[VAPI Call Log] Message keys:", Object.keys(message || {}));
    console.log("[VAPI Call Log] Client ID:", clientId);
    
    // VAPI provides call ID at message.call.id, fallback to message.id
    const callId = message?.call?.id || message?.id;
    const assistantId = message?.assistant?.id;
    
    console.log("[VAPI Call Log] Extracted call ID:", callId);
    console.log("[VAPI Call Log] Extracted assistant ID:", assistantId);
    console.log("[VAPI Call Log] Message.call:", JSON.stringify(message?.call || {}, null, 2));
    console.log("[VAPI Call Log] Message.assistant:", JSON.stringify(message?.assistant || {}, null, 2));
    
    if (!callId || !assistantId) {
      console.warn(
        "[VAPI Call Log] Call log save skipped: missing call ID or assistant ID",
        { callId, assistantId }
      );
      return;
    }

    try {
      // Find the agent to get the reference
      const agent = await Agent.findOne({
        agentId: message.assistant.id,
        provider: "vapi",
      }).populate("createdBy");

      if (!agent || agent.createdBy._id.toString() !== clientId.toString()) {
        console.warn(
          `VAPI call log save skipped: agent ${message.assistant.id} not found or not owned by client ${clientId}`
        );
        return;
      }

      // Calculate duration
      let duration = null;
      let startTime = null;
      let endTime = null;

      if (message.startedAt) {
        startTime = new Date(message.startedAt);
      }
      if (message.endedAt) {
        endTime = new Date(message.endedAt);
      }
      if (startTime && endTime) {
        duration = (endTime - startTime) / 1000; // Convert to seconds
      }

      // Extract phone numbers
      const assistantPhoneNumber =
        message.phoneNumber?.number ||
        message.assistantPhoneNumber ||
        message.assistantNumber ||
        message.participants?.assistant?.phoneNumber ||
        null;
      const customerPhoneNumber =
        message.customer?.number ||
        message.customerPhoneNumber ||
        message.customerNumber ||
        message.participants?.customer?.phoneNumber ||
        null;
      
      console.log("[VAPI Call Log] Extracted phone numbers:", {
        assistant: assistantPhoneNumber,
        customer: customerPhoneNumber,
      });

      // Determine call direction
      let callDirection = "Unknown";
      if (message.call?.type) {
        // Check message.call.type first (e.g., "inboundPhoneCall")
        const callType = message.call.type;
        if (callType.includes("inbound")) {
          callDirection = "Inbound";
        } else if (callType.includes("outbound")) {
          callDirection = "Outbound";
        }
      } else if (message.direction) {
        callDirection =
          message.direction.charAt(0).toUpperCase() +
          message.direction.slice(1);
      } else if (message.type) {
        if (message.type === "inbound" || message.type === "inbound_call") {
          callDirection = "Inbound";
        } else if (
          message.type === "outbound" ||
          message.type === "outbound_call"
        ) {
          callDirection = "Outbound";
        } else {
          callDirection =
            message.type.charAt(0).toUpperCase() + message.type.slice(1);
        }
      }
      
      console.log("[VAPI Call Log] Call direction:", callDirection);

      // Extract messages/transcript
      let messages = [];
      if (Array.isArray(message.messages)) {
        messages = message.messages.map((msg) => ({
          role: msg.role === "assistant" ? "bot" : msg.role || "user",
          message: msg.message || msg.content || "",
          content: msg.content || msg.message || "",
          time: msg.time || 0,
        }));
      }

      // Extract recording URLs
      const recording = {
        mono:
          message.recordingUrl ||
          message.artifact?.recording?.mono?.combinedUrl ||
          null,
        stereo:
          message.stereoRecordingUrl ||
          message.artifact?.recording?.stereoUrl ||
          null,
        assistant: message.artifact?.recording?.mono?.assistantUrl || null,
        customer: message.artifact?.recording?.mono?.customerUrl || null,
      };

      // Extract cost from VAPI webhook
      // VAPI provides cost at message.cost (total cost in dollars)
      const providerCost = message.cost || message.costBreakdown?.total || null;
      
      // Calculate Client Cost based on Plan (same logic as Retell)
      let calculatedCost = 0;
      try {
        const subscription = await Subscription.findOne({
          client_id: clientId,
          status: { $in: ["active", "trialing", "past_due"] },
        }).populate("client_plan_id");

        const pricePerMinuteCents =
          subscription?.client_plan_id?.addon_credit_pricing?.price_per_minute ||
          150; // Default to 150 cents if not found

        // duration is in seconds
        const durationMinutes = (duration || 0) / 60;
        calculatedCost = durationMinutes * (pricePerMinuteCents / 100);

        console.log("💰 [VAPI COST CALCULATION]", {
          durationSeconds: duration,
          pricePerMinuteCents,
          calculatedCostDollars: calculatedCost,
          providerCost,
        });
      } catch (err) {
        console.error("Error calculating VAPI cost from plan:", err);
        // Fallback calculation with default rate
        const durationMinutes = (duration || 0) / 60;
        calculatedCost = durationMinutes * (150 / 100);
      }
      
      console.log("[VAPI Call Log] Extracted cost:", {
        cost: message.cost,
        costBreakdownTotal: message.costBreakdown?.total,
        providerCost,
        calculatedCost,
      });

      // Check if call log already exists (update if exists, create if not)
      const existingCallLog = await CallLog.findOne({
        provider: "vapi",
        callId: callId,
      });

      console.log("[VAPI Call Log] Existing call log found:", existingCallLog ? existingCallLog._id : "none");

      const callLogData = {
        callId: callId,
        assistantId: message.assistant.id,
        provider: "vapi",
        assistantPhoneNumber,
        customerPhoneNumber,
        callDirection,
        endedReason: message.endedReason || null,
        successEvaluation: 
          message.analysis?.successEvaluation ?? 
          message.successEvaluation ?? 
          message.call?.analysis?.successEvaluation ?? 
          message.artifact?.successEvaluation ??
          "N/A",
        startTime: startTime || new Date(),
        endTime,
        duration,
        transcript: message.transcript || "",
        messages,
        recording,
        cost: calculatedCost, // Calculated based on client plan
        providerCost: providerCost, // VAPI's reported cost
        createdBy: clientId,
        agent: agent._id,
        providerData: message,
      };

      console.log("[VAPI Call Log] Call log data to save:", JSON.stringify({
        callId: callLogData.callId,
        assistantId: callLogData.assistantId,
        provider: callLogData.provider,
        assistantPhoneNumber: callLogData.assistantPhoneNumber,
        customerPhoneNumber: callLogData.customerPhoneNumber,
        callDirection: callLogData.callDirection,
        startTime: callLogData.startTime,
        endTime: callLogData.endTime,
        duration: callLogData.duration,
        transcriptLength: callLogData.transcript?.length || 0,
        messagesCount: callLogData.messages?.length || 0,
      }, null, 2));

      if (existingCallLog) {
        // Update existing call log
        Object.assign(existingCallLog, callLogData);
        await existingCallLog.save();
        console.log(`[VAPI Call Log] ✅ Updated VAPI call log: ${callId}`);
        console.log("[VAPI Call Log] ===== Call log save complete =====");
      } else {
        // Create new call log
        const savedLog = await CallLog.create(callLogData);
        console.log(`[VAPI Call Log] ✅ Created VAPI call log: ${callId}`);
        console.log(`[VAPI Call Log] Saved call log ID: ${savedLog._id}`);
        console.log("[VAPI Call Log] ===== Call log save complete =====");
      }
    } catch (error) {
      console.error("[VAPI Call Log] ❌ Error saving VAPI call log:", error);
      console.error("[VAPI Call Log] Error stack:", error.stack);
      throw error;
    }
  }

  /**
   * Save Retell call log to database
   * @param {Object} callData - Retell webhook call data
   * @param {string} clientId - Client user ID
   */
  static async saveRetellCallLog(callData, clientId) {
    if (!callData?.call_id || !callData?.agent_id) {
      console.warn("Retell call log save skipped: missing call ID or agent ID");
      return;
    }

    try {
      // Find the agent to get the reference
      const agent = await Agent.findOne({
        agentId: callData.agent_id,
        provider: "retell",
      }).populate("createdBy");

      if (!agent || agent.createdBy._id.toString() !== clientId.toString()) {
        console.warn(
          `Retell call log save skipped: agent ${callData.agent_id} not found or not owned by client ${clientId}`
        );
        return;
      }

      // Extract timing
      let startTime = null;
      let endTime = null;
      let duration = null;

      if (callData.start_timestamp) {
        startTime = new Date(callData.start_timestamp);
      }
      if (callData.end_timestamp) {
        endTime = new Date(callData.end_timestamp);
      }
      if (callData.duration_ms) {
        duration = callData.duration_ms / 1000; // Convert to seconds
      }

      // Determine call direction and extract phone numbers
      let callDirection = "Unknown";
      let assistantPhoneNumber = null;
      let customerPhoneNumber = null;

      const isInbound =
        callData.direction === "inbound" ||
        callData.call_type === "inbound" ||
        callData.call_type === "inbound_call";
      const isOutbound =
        callData.direction === "outbound" ||
        callData.call_type === "outbound" ||
        callData.call_type === "outbound_call";

      if (isInbound) {
        callDirection = "Inbound";
        customerPhoneNumber = callData.from_number || null;
        assistantPhoneNumber = callData.to_number || null;
      } else if (isOutbound) {
        callDirection = "Outbound";
        assistantPhoneNumber = callData.from_number || null;
        customerPhoneNumber = callData.to_number || null;
      } else if (callData.call_type === "web_call") {
        callDirection = "Web Call";
        assistantPhoneNumber = callData.from_number || null;
        customerPhoneNumber = callData.to_number || null;
      } else {
        assistantPhoneNumber = callData.from_number || null;
        customerPhoneNumber = callData.to_number || null;
      }

      // Extract transcript
      let transcript = "";
      if (callData.transcript) {
        transcript = callData.transcript;
      } else if (Array.isArray(callData.transcript_object)) {
        transcript = callData.transcript_object
          .map((entry) => `${entry.role}: ${entry.content}`)
          .join("\n");
      }

      // Extract messages
      let messages = [];
      const transcriptWithToolCalls =
        callData.transcript_with_tool_calls || callData.transcript_object || [];
      if (Array.isArray(transcriptWithToolCalls)) {
        messages = transcriptWithToolCalls.map((msg) => {
          const time =
            msg.words && msg.words.length > 0
              ? Math.floor(msg.words[0].start || 0)
              : 0;
          return {
            role: msg.role === "agent" ? "bot" : msg.role || "user",
            message: msg.content || "",
            content: msg.content || "",
            time,
          };
        });
      }

      // Extract recording URLs
      const recording = {
        mono: callData.recording_url || null,
        stereo: callData.recording_multi_channel_url || null,
        assistant: null, // Retell doesn't provide separate channels
        customer: null,
      };

      // Extract call analysis
      const callAnalysis = callData.call_analysis
        ? {
            callSummary: callData.call_analysis.call_summary || null,
            userSentiment: callData.call_analysis.user_sentiment || null,
            inVoicemail: callData.call_analysis.in_voicemail || false,
            customAnalysisData:
              callData.call_analysis.custom_analysis_data || {},
          }
        : null;

      // Extract post-call analysis data
      console.log(
        "\n💾 [POST-CALL ANALYSIS] ===== Extracting Post-Call Analysis Data ====="
      );
      console.log(`💾 [POST-CALL ANALYSIS] Call ID: ${callData.call_id}`);
      console.log(`💾 [POST-CALL ANALYSIS] Agent ID: ${callData.agent_id}`);

      const postCallAnalysisData =
        WebhookController.extractRetellPostCallValues({ call: callData });

      console.log(`💾 [POST-CALL ANALYSIS] Extracted Data:`);
      console.log(JSON.stringify(postCallAnalysisData, null, 2));
      console.log(
        `💾 [POST-CALL ANALYSIS] Data Keys: ${
          Object.keys(postCallAnalysisData).join(", ") || "NONE"
        }`
      );
      console.log(
        `💾 [POST-CALL ANALYSIS] Data Count: ${
          Object.keys(postCallAnalysisData).length
        }`
      );

      if (Object.keys(postCallAnalysisData).length === 0) {
        console.log(
          `⚠️  [POST-CALL ANALYSIS] WARNING: No post-call analysis data extracted!`
        );
      } else {
        console.log(
          `✅ [POST-CALL ANALYSIS] Successfully extracted ${
            Object.keys(postCallAnalysisData).length
          } values`
        );
      }

      // Extract provider cost (Retell's cost)
      const providerCost = callData.call_cost?.combined_cost || null;

      // Calculate Client Cost based on Plan
      let calculatedCost = 0;
      try {
        const subscription = await Subscription.findOne({
          client_id: clientId,
          status: { $in: ["active", "trialing", "past_due"] },
        }).populate("client_plan_id");

        const pricePerMinuteCents =
          subscription?.client_plan_id?.addon_credit_pricing?.price_per_minute ||
          150; // Default to 150 cents if not found

        // duration is in seconds
        const durationMinutes = duration / 60;
        calculatedCost = durationMinutes * (pricePerMinuteCents / 100);

        console.log("💰 [COST CALCULATION]", {
          durationSeconds: duration,
          pricePerMinuteCents,
          calculatedCostDollars: calculatedCost,
          providerCost,
        });
      } catch (err) {
        console.error("Error calculating cost from plan:", err);
        // Fallback calculation with default rate
        const durationMinutes = duration / 60;
        calculatedCost = durationMinutes * (150 / 100);
      }

      // Check if call log already exists (update if exists, create if not)
      const existingCallLog = await CallLog.findOne({
        provider: "retell",
        callId: callData.call_id,
      });

      console.log(`\n💾 [CALL LOG] Checking for existing call log...`);
      console.log(`💾 [CALL LOG] Call ID: ${callData.call_id}`);
      console.log(
        `💾 [CALL LOG] Existing Call Log: ${
          existingCallLog ? "FOUND (will update)" : "NOT FOUND (will create)"
        }`
      );
      if (existingCallLog) {
        console.log(
          `💾 [CALL LOG] Existing Call Log ID: ${existingCallLog._id}`
        );
      }

      const callLogData = {
        callId: callData.call_id,
        assistantId: callData.agent_id,
        provider: "retell",
        assistantPhoneNumber,
        customerPhoneNumber,
        callDirection,
        callType: callData.call_type || null,
        callStatus: callData.call_status || null,
        endedReason: callData.disconnection_reason || null,
        disconnectionReason: callData.disconnection_reason || null,
        successEvaluation:
          callData.call_analysis?.call_successful !== undefined
            ? String(callData.call_analysis.call_successful)
            : postCallAnalysisData?.successEvaluation ||
              postCallAnalysisData?.Success ||
              postCallAnalysisData?.success ||
              postCallAnalysisData?.["Call Successful"] ||
              "N/A",
        callSuccessful: callData.call_analysis?.call_successful || null,
        startTime: startTime || new Date(),
        endTime,
        duration,
        durationMs: callData.duration_ms || null,
        providerCost,
        cost: calculatedCost,
        transcript,
        messages,
        recording,
        callAnalysis,
        postCallAnalysisData,
        createdBy: clientId,
        agent: agent._id,
        providerData: callData,
      };

      console.log("\n💾 [CALL LOG] ===== Saving to Database =====");
      console.log(`💾 [CALL LOG] Call ID: ${callData.call_id}`);
      console.log(`💾 [CALL LOG] Post-Call Analysis Data to Save:`);
      console.log(JSON.stringify(callLogData.postCallAnalysisData, null, 2));

      if (existingCallLog) {
        // Update existing call log
        console.log(`💾 [CALL LOG] Updating existing call log...`);
        Object.assign(existingCallLog, callLogData);
        await existingCallLog.save();
        console.log(
          `✅ [CALL LOG] Successfully UPDATED call log: ${callData.call_id}`
        );
        console.log(`💾 [CALL LOG] Call Log ID: ${existingCallLog._id}`);
        console.log(`💾 [CALL LOG] Post-call analysis data saved to database`);
        console.log(
          `💾 [CALL LOG] Saved values: ${
            Object.keys(callLogData.postCallAnalysisData || {}).join(", ") ||
            "NONE"
          }`
        );
      } else {
        // Create new call log - use findOneAndUpdate with upsert to handle race conditions
        try {
          console.log(`💾 [CALL LOG] Creating new call log...`);
          const newCallLog = await CallLog.create(callLogData);
          console.log(
            `✅ [CALL LOG] Successfully CREATED call log: ${callData.call_id}`
          );
          console.log(`💾 [CALL LOG] Call Log ID: ${newCallLog._id}`);
          console.log(
            `💾 [CALL LOG] Post-call analysis data saved to database`
          );
          console.log(
            `💾 [CALL LOG] Saved values: ${
              Object.keys(callLogData.postCallAnalysisData || {}).join(", ") ||
              "NONE"
            }`
          );
        } catch (createError) {
          // Handle duplicate key error (race condition - another process created it)
          if (
            createError.code === 11000 ||
            createError.message?.includes("duplicate key")
          ) {
            console.log(
              `⚠️  [CALL LOG] Duplicate key detected - call log was created by another process`
            );
            console.log(
              `💾 [CALL LOG] Fetching existing call log to update...`
            );

            // Fetch the existing call log and update it
            const raceConditionCallLog = await CallLog.findOne({
              provider: "retell",
              callId: callData.call_id,
            });

            if (raceConditionCallLog) {
              console.log(`💾 [CALL LOG] Found existing call log, updating...`);
              Object.assign(raceConditionCallLog, callLogData);
              await raceConditionCallLog.save();
              console.log(
                `✅ [CALL LOG] Successfully UPDATED call log (race condition handled): ${callData.call_id}`
              );
              console.log(
                `💾 [CALL LOG] Call Log ID: ${raceConditionCallLog._id}`
              );
              console.log(
                `💾 [CALL LOG] Post-call analysis data saved to database`
              );
              console.log(
                `💾 [CALL LOG] Saved values: ${
                  Object.keys(callLogData.postCallAnalysisData || {}).join(
                    ", "
                  ) || "NONE"
                }`
              );
            } else {
              console.error(
                `❌ [CALL LOG] Duplicate key error but call log not found - this should not happen`
              );
              throw createError;
            }
          } else {
            // Re-throw if it's not a duplicate key error
            throw createError;
          }
        }
      }
      console.log(`💾 [CALL LOG] ===== Database Save Complete =====\n`);
    } catch (error) {
      console.error(
        "\n❌ [POST-CALL ANALYSIS] ===== ERROR Saving to Database ====="
      );
      console.error(`❌ [POST-CALL ANALYSIS] Call ID: ${callData.call_id}`);
      console.error(`❌ [POST-CALL ANALYSIS] Error Message: ${error.message}`);
      console.error(`❌ [POST-CALL ANALYSIS] Error Stack: ${error.stack}`);
      console.error(`❌ [POST-CALL ANALYSIS] Full Error:`, error);
      console.error(
        `❌ [POST-CALL ANALYSIS] ===== Database Save Failed =====\n`
      );
      throw error;
    }
  }
}

/**
 * Detect if a call is a test call based on call type
 * @param {Object} callData - The call data from Retell webhook
 * @returns {boolean} - True if this appears to be a test call
 */
function detectTestCall(callData) {
  const callType = callData.call_type;

  // Test calls are web calls (from Retell dashboard testing interface)
  const isWebCall = callType === "web_call";

  if (isWebCall) {
    console.log(
      `   🚨 Test call detected: "${callData.agent_name}" (web_call)`
    );
    return true;
  }

  return false;
}

module.exports = WebhookController;
