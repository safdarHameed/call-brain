/**
 * Stripe Connect Service
 * Handles admin and agency Stripe account connections via Stripe Connect Standard OAuth.
 */

const Stripe = require("stripe");
const crypto = require("crypto");
const AppError = require("../../utils/AppError");
const User = require("../../models/user");

// Use environment variable for Stripe secret key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

class StripeConnectService {
  /**
   * Generates Stripe Connect OAuth authorization URL.
   * @param {string} userId - The user's ID.
   * @param {string} email - The user's email.
   * @param {string} role - The user's role (admin or agency).
   * @returns {Promise<Object>} Object containing authorization URL and state.
   */
  static async createOAuthUrl(userId, email, role) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new AppError("User not found", 404);
      }

      if (user.stripeAccountId) {
        throw new AppError("User already has a connected Stripe account", 400);
      }

      // Generate a secure state parameter
      const state = crypto.randomBytes(32).toString("hex");

      // Store state temporarily (expires in 10 minutes)
      await User.findByIdAndUpdate(userId, {
        stripeOAuthState: state,
        stripeOAuthStateExpiry: new Date(Date.now() + 10 * 60 * 1000),
      });

      const clientId = process.env.STRIPE_CONNECT_CLIENT_ID;
      if (!clientId) {
        throw new AppError("Stripe Connect Client ID not configured", 500);
      }

      const baseUrl = process.env.BASE_URL || "http://localhost:4000";
      const redirectUri = `${baseUrl}/api/v1/stripe/oauth/callback`;

      // Build OAuth URL
      const oauthUrl = new URL("https://connect.stripe.com/oauth/authorize");
      oauthUrl.searchParams.set("response_type", "code");
      oauthUrl.searchParams.set("client_id", clientId);
      oauthUrl.searchParams.set("scope", "read_write");
      oauthUrl.searchParams.set("redirect_uri", redirectUri);
      oauthUrl.searchParams.set("state", state);

      // Optional: pre-fill user email
      if (email) {
        oauthUrl.searchParams.set("stripe_user[email]", email);
      }

      return {
        authorizationUrl: oauthUrl.toString(),
        state,
        redirectUri,
      };
    } catch (err) {
      throw new AppError("Failed to create OAuth URL: " + err.message, 500);
    }
  }

  /**
   * Handles OAuth callback and stores account ID only.
   * @param {string} code - Authorization code from Stripe.
   * @param {string} state - State parameter for CSRF protection.
   * @returns {Promise<Object>} Object containing account information.
   */
  static async handleOAuthCallback(code, state) {
    try {
      if (!code) {
        throw new AppError("Authorization code is required", 400);
      }

      if (!state) {
        throw new AppError("State parameter is required", 400);
      }

      // Find user by state
      const user = await User.findOne({
        stripeOAuthState: state,
        stripeOAuthStateExpiry: { $gt: new Date() },
      });

      if (!user) {
        throw new AppError("Invalid or expired state parameter", 400);
      }

      // Exchange authorization code for access token (we only need the account ID)
      const tokenResponse = await stripe.oauth.token({
        grant_type: "authorization_code",
        code,
      });

      const { stripe_user_id } = tokenResponse;

      // Get account details using platform token + account ID
      const account = await stripe.accounts.retrieve(stripe_user_id, {
        stripeAccount: stripe_user_id,
      });

      // Update user with Stripe account information (only account ID and status)
      await User.findByIdAndUpdate(user._id, {
        stripeAccountId: stripe_user_id,
        stripeAccountStatus: this.determineAccountStatus(account),
        stripeOnboardingCompleted:
          account.details_submitted &&
          !account.requirements.currently_due.length,
        stripeChargesEnabled: account.charges_enabled,
        stripePayoutsEnabled: account.payouts_enabled,
        // Clear OAuth state
        stripeOAuthState: null,
        stripeOAuthStateExpiry: null,
      });

      return {
        accountId: stripe_user_id,
        accountStatus: this.determineAccountStatus(account),
        onboardingCompleted:
          account.details_submitted &&
          !account.requirements.currently_due.length,
        userId: user._id,
      };
    } catch (err) {
      if (err.type === "StripeInvalidGrantError") {
        throw new AppError("Invalid authorization code", 400);
      }
      throw new AppError(
        "Failed to handle OAuth callback: " + err.message,
        500
      );
    }
  }

  /**
   * Retrieves the status of a Stripe Connect account.
   * @param {string} userId - The user's ID.
   * @returns {Promise<Object>} Account status information.
   */
  static async getAccountStatus(userId) {
    try {
      const user = await User.findById(userId);
      if (!user || !user.stripeAccountId) {
        return {
          connected: false,
          status: null,
          onboardingCompleted: false,
        };
      }

      // Retrieve account details using platform token + account ID
      const account = await stripe.accounts.retrieve(user.stripeAccountId, {
        stripeAccount: user.stripeAccountId,
      });

      // Update user status based on Stripe account
      const status = this.determineAccountStatus(account);
      const onboardingCompleted =
        account.details_submitted && !account.requirements.currently_due.length;

      await User.findByIdAndUpdate(userId, {
        stripeAccountStatus: status,
        stripeOnboardingCompleted: onboardingCompleted,
        stripeChargesEnabled: account.charges_enabled,
        stripePayoutsEnabled: account.payouts_enabled,
      });

      return {
        connected: true,
        status,
        onboardingCompleted,
        accountId: account.id,
        capabilities: account.capabilities,
        requirements: account.requirements,
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        country: account.country,
        defaultCurrency: account.default_currency,
      };
    } catch (err) {
      throw new AppError(
        "Failed to retrieve account status: " + err.message,
        500
      );
    }
  }

  /**
   * Checks if user has active subscriptions or plans that would prevent Stripe account change.
   * @param {string} userId - The user's ID.
   * @param {string} role - The user's role.
   * @returns {Promise<Object>} Object with check results and details.
   */

  /**
   * Deauthorizes (disconnects) a Stripe Connect account.
   * @param {string} userId - The user's ID.
   * @returns {Promise<void>}
   */
  static async deauthorizeAccount(userId) {
    try {
      const user = await User.findById(userId);
      if (!user || !user.stripeAccountId) {
        throw new AppError("No Stripe account found to disconnect", 404);
      }

      // Deauthorize the account
      await stripe.oauth.deauthorize({
        client_id: process.env.STRIPE_CONNECT_CLIENT_ID,
        stripe_user_id: user.stripeAccountId,
      });

      // Clear Stripe data from user (simplified)
      await User.findByIdAndUpdate(userId, {
        stripeAccountId: null,
        stripeAccountStatus: null,
        stripeOnboardingCompleted: false,
        stripeChargesEnabled: false,
        stripePayoutsEnabled: false,
      });
    } catch (err) {
      throw new AppError(
        "Failed to deauthorize Stripe account: " + err.message,
        500
      );
    }
  }

  /**
   * Creates a payment with revenue split using connected account.
   * @param {string} userId - The user ID of the connected account.
   * @param {number} amount - Payment amount in cents.
   * @param {string} currency - Currency code.
   * @param {number} applicationFeeAmount - Platform fee in cents.
   * @param {Object} paymentMethodData - Payment method information.
   * @returns {Promise<Object>} Payment intent object.
   */
  static async createPaymentWithSplit(
    userId,
    amount,
    currency,
    applicationFeeAmount,
    paymentMethodData = {}
  ) {
    try {
      // Use token refresh helper to create payment
      const paymentIntent = await this.executeWithTokenRefresh(
        userId,
        async (userStripe) => {
          return await userStripe.paymentIntents.create({
            amount,
            currency,
            application_fee_amount: applicationFeeAmount,
            ...paymentMethodData,
          });
        }
      );

      return paymentIntent;
    } catch (err) {
      throw new AppError(
        "Failed to create payment with split: " + err.message,
        500
      );
    }
  }

  /**
   * Creates a subscription with revenue split using connected account.
   * @param {string} userId - The user ID of the connected account.
   * @param {string} customerId - The customer ID.
   * @param {string} priceId - The price ID.
   * @param {number} applicationFeePercent - Platform fee percentage.
   * @returns {Promise<Object>} Subscription object.
   */
  static async createSubscriptionWithSplit(
    userId,
    customerId,
    priceId,
    applicationFeePercent
  ) {
    try {
      // Use token refresh helper to create subscription
      const subscription = await this.executeWithTokenRefresh(
        userId,
        async (userStripe) => {
          return await userStripe.subscriptions.create({
            customer: customerId,
            items: [{ price: priceId }],
            application_fee_percent: applicationFeePercent,
          });
        }
      );

      return subscription;
    } catch (err) {
      throw new AppError(
        "Failed to create subscription with split: " + err.message,
        500
      );
    }
  }

  /**
   * Handles Stripe Connect webhooks.
   * @param {Object} event - The Stripe webhook event.
   * @returns {Promise<void>}
   */
  static async handleWebhook(event) {
    try {
      switch (event.type) {
        case "account.updated":
          await this.handleAccountUpdated(event.data.object);
          break;
        case "account.application.deauthorized":
          await this.handleAccountDeauthorized(event.data.object);
          break;
        default:
          console.log(`Unhandled webhook event type: ${event.type}`);
      }
    } catch (err) {
      console.error("Error handling webhook:", err);
      throw err;
    }
  }

  /**
   * Handles account.updated webhook events.
   * @param {Object} account - The Stripe account object.
   * @returns {Promise<void>}
   */
  static async handleAccountUpdated(account) {
    try {
      // Find user by account ID
      const user = await User.findOne({ stripeAccountId: account.id });
      if (!user) return;

      const status = this.determineAccountStatus(account);
      const onboardingCompleted =
        account.details_submitted && !account.requirements.currently_due.length;

      await User.findByIdAndUpdate(user._id, {
        stripeAccountStatus: status,
        stripeOnboardingCompleted: onboardingCompleted,
        stripeChargesEnabled: account.charges_enabled,
        stripePayoutsEnabled: account.payouts_enabled,
      });
    } catch (err) {
      console.error("Error handling account updated webhook:", err);
    }
  }

  /**
   * Handles account.application.deauthorized webhook events.
   * @param {Object} account - The Stripe account object.
   * @returns {Promise<void>}
   */
  static async handleAccountDeauthorized(account) {
    try {
      // Find user by account ID
      const user = await User.findOne({ stripeAccountId: account.id });
      if (!user) return;

      await User.findByIdAndUpdate(user._id, {
        stripeAccountId: null,
        stripeAccountStatus: null,
        stripeOnboardingCompleted: false,
        stripeChargesEnabled: false,
        stripePayoutsEnabled: false,
      });
    } catch (err) {
      console.error("Error handling account deauthorized webhook:", err);
    }
  }

  /**
   * Determines account status based on Stripe account object.
   * @param {Object} account - The Stripe account object.
   * @returns {string} The account status.
   */
  static determineAccountStatus(account) {
    if (account.requirements.disabled_reason) {
      return "rejected";
    }
    if (account.requirements.currently_due.length > 0) {
      return "restricted";
    }
    if (account.charges_enabled && account.payouts_enabled) {
      return "enabled";
    }
    return "pending";
  }
  /**
   * Creates a product on a connected Stripe account.
   * @param {Object} productData - { name, description }
   * @param {String} stripeAccountId - Connected account ID
   * @returns {Promise<Object>} Stripe product object
   */
  static async createProduct(productData, stripeAccountId) {
    return await stripe.products.create(productData, {
      stripeAccount: stripeAccountId,
    });
  }

  /**
   * Creates a price on a connected Stripe account.
   * @param {Object} priceData - { product, unit_amount, currency, recurring }
   * @param {String} stripeAccountId - Connected account ID
   * @returns {Promise<Object>} Stripe price object
   */
  static async createPrice(priceData, stripeAccountId) {
    return await stripe.prices.create(priceData, {
      stripeAccount: stripeAccountId,
    });
  }
  /**
   * Creates a Stripe Checkout session for subscriptions.
   * @param {Object} sessionData - { priceId, successUrl, cancelUrl, customerEmail, trialDays }
   * @param {String} stripeAccountId - Connected account ID
   * @returns {Promise<Object>} Stripe Checkout session object
   */
  static async createCheckoutSession(sessionData, stripeAccountId) {
    const sessionConfig = {
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: sessionData.priceId,
          quantity: 1,
        },
      ],
      customer_email: sessionData.customerEmail,
      client_reference_id: sessionData.clientReferenceId,
      success_url: sessionData.successUrl,
      cancel_url: sessionData.cancelUrl,
      metadata: sessionData.metadata,
    };

    // Add trial period if specified
    if (sessionData.trialDays && sessionData.trialDays > 0) {
      const trialEnd =
        Math.floor(Date.now() / 1000) + sessionData.trialDays * 86400; // Unix timestamp in seconds
      sessionConfig.subscription_data = {
        trial_end: trialEnd,
        trial_settings: {
          end_behavior: {
            missing_payment_method: "cancel", // Cancel subscription if payment method is missing
          },
        },
      };
    }

    return await stripe.checkout.sessions.create(sessionConfig, {
      stripeAccount: stripeAccountId,
    });
  }

  /**
   * Creates a Stripe Customer Portal session
   * @param {Object} sessionData - { customer, return_url }
   * @param {String} stripeAccountId - Connected account ID
   * @returns {Promise<Object>} Portal session with URL
   */
  static async createCustomerPortalSession(sessionData, stripeAccountId) {
    try {
      const session = await stripe.billingPortal.sessions.create(
        {
          customer: sessionData.customer,
          return_url: sessionData.return_url,
        },
        {
          stripeAccount: stripeAccountId, // Use agency's connected account
        }
      );

      return session;
    } catch (err) {
      throw new AppError(
        "Failed to create customer portal session: " + err.message,
        500
      );
    }
  }
}

module.exports = StripeConnectService;
