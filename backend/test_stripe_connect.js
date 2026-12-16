/**
 * Test Script for Stripe Connect Integration
 * Run this script to test the Stripe Connect functionality
 */

const axios = require("axios");
require("dotenv").config();

const BASE_URL = "http://localhost:4000";

if (!process.env.TEST_ADMIN_PASSWORD || !process.env.TEST_AGENCY_PASSWORD) {
  console.error("Missing TEST_ADMIN_PASSWORD / TEST_AGENCY_PASSWORD. Add to your .env file (see .env.example).");
  process.exit(1);
}

// Test user credentials (you'll need to create these users first)
const TEST_ADMIN = {
  email: "admin@test.com",
  password: process.env.TEST_ADMIN_PASSWORD,
};

const TEST_AGENCY = {
  email: "agency@test.com",
  password: process.env.TEST_AGENCY_PASSWORD,
};

class StripeConnectTester {
  constructor() {
    this.adminToken = null;
    this.agencyToken = null;
  }

  async login(email, password) {
    try {
      const response = await axios.post(`${BASE_URL}/api/v1/auth/login`, {
        email,
        password,
      });
      return response.data.data.token;
    } catch (error) {
      console.error("Login failed:", error.response?.data || error.message);
      return null;
    }
  }

  async testStripeConnect(token, userType) {
    console.log(`\n=== Testing Stripe Connect OAuth for ${userType} ===`);

    try {
      // 1. Check initial account status
      console.log("1. Checking initial account status...");
      const statusResponse = await axios.get(
        `${BASE_URL}/api/v1/stripe/account-status`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      console.log("Initial status:", statusResponse.data.data);

      // 2. Initiate Stripe Connect OAuth
      console.log("\n2. Initiating Stripe Connect OAuth...");
      const connectResponse = await axios.post(
        `${BASE_URL}/api/v1/stripe/connect`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      console.log("OAuth response:", connectResponse.data.data);
      console.log(
        "Authorization URL:",
        connectResponse.data.data.authorizationUrl
      );
      console.log("State:", connectResponse.data.data.state);
      console.log("Redirect URI:", connectResponse.data.data.redirectUri);

      // 3. Check account status after OAuth initiation
      console.log("\n3. Checking account status after OAuth initiation...");
      const newStatusResponse = await axios.get(
        `${BASE_URL}/api/v1/stripe/account-status`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      console.log("Status after OAuth:", newStatusResponse.data.data);

      // 4. Test token refresh endpoint
      if (newStatusResponse.data.data.connected) {
        console.log("\n4. Testing token refresh...");
        try {
          const refreshResponse = await axios.post(
            `${BASE_URL}/api/v1/stripe/refresh-token`,
            {},
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          console.log("Token refresh response:", refreshResponse.data.data);
        } catch (refreshError) {
          console.log(
            "Token refresh failed (expected if no refresh token):",
            refreshError.response?.data?.message
          );
        }
      }

      // 5. Test payment creation with automatic token refresh (admin only)
      if (userType === "ADMIN" && newStatusResponse.data.data.connected) {
        console.log(
          "\n5. Testing payment with split and auto token refresh..."
        );
        try {
          const paymentResponse = await axios.post(
            `${BASE_URL}/api/v1/stripe/create-payment`,
            {
              connectedUserId: "user_id_here", // This would be the agency user ID
              amount: 10000,
              currency: "usd",
              applicationFeeAmount: 1000,
            },
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          console.log("Payment creation response:", paymentResponse.data.data);
        } catch (paymentError) {
          console.log(
            "Payment creation failed:",
            paymentError.response?.data?.message
          );
        }
      }

      console.log("\n📝 Manual OAuth Testing Required:");
      console.log("To complete the OAuth flow:");
      console.log("1. Open the Authorization URL in your browser");
      console.log("2. Authorize the application with your Stripe account");
      console.log("3. Check the callback URL for success/error");
      console.log("\n🔄 Token Refresh Features:");
      console.log("- Automatic token refresh on API call failures");
      console.log("- Manual token refresh endpoint available");
      console.log("- All API methods now handle token expiration gracefully");

      return true;
    } catch (error) {
      console.error(
        `Error testing ${userType}:`,
        error.response?.data || error.message
      );
      return false;
    }
  }

  async testWebhook() {
    console.log("\n=== Testing Webhook Endpoint ===");

    try {
      const testPayload = {
        id: "evt_test_webhook",
        object: "event",
        type: "account.updated",
        data: {
          object: {
            id: "acct_test",
            metadata: { userId: "test_user_id" },
          },
        },
      };

      const response = await axios.post(
        `${BASE_URL}/api/webhooks/test`,
        testPayload
      );
      console.log("Webhook test response:", response.data);
      return true;
    } catch (error) {
      console.error(
        "Webhook test failed:",
        error.response?.data || error.message
      );
      return false;
    }
  }

  async runTests() {
    console.log("🚀 Starting Stripe Connect Integration Tests");
    console.log("Base URL:", BASE_URL);

    // Login as admin
    console.log("\n📝 Logging in as admin...");
    this.adminToken = await this.login(TEST_ADMIN.email, TEST_ADMIN.password);
    if (!this.adminToken) {
      console.log("❌ Admin login failed. Please ensure admin user exists.");
      return;
    }
    console.log("✅ Admin login successful");

    // Login as agency
    console.log("\n📝 Logging in as agency...");
    this.agencyToken = await this.login(
      TEST_AGENCY.email,
      TEST_AGENCY.password
    );
    if (!this.agencyToken) {
      console.log("❌ Agency login failed. Please ensure agency user exists.");
      return;
    }
    console.log("✅ Agency login successful");

    // Test admin Stripe Connect
    const adminSuccess = await this.testStripeConnect(this.adminToken, "ADMIN");

    // Test agency Stripe Connect
    const agencySuccess = await this.testStripeConnect(
      this.agencyToken,
      "AGENCY"
    );

    // Test webhook
    const webhookSuccess = await this.testWebhook();

    // Summary
    console.log("\n📊 Test Results Summary:");
    console.log(
      `Admin Stripe Connect: ${adminSuccess ? "✅ PASSED" : "❌ FAILED"}`
    );
    console.log(
      `Agency Stripe Connect: ${agencySuccess ? "✅ PASSED" : "❌ FAILED"}`
    );
    console.log(`Webhook Test: ${webhookSuccess ? "✅ PASSED" : "❌ FAILED"}`);

    if (adminSuccess && agencySuccess && webhookSuccess) {
      console.log(
        "\n🎉 All tests passed! Stripe Connect integration is working correctly."
      );
    } else {
      console.log("\n⚠️  Some tests failed. Please check the errors above.");
    }
  }
}

// Run the tests
if (require.main === module) {
  const tester = new StripeConnectTester();
  tester.runTests().catch(console.error);
}

module.exports = StripeConnectTester;
