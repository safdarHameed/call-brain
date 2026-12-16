require("dotenv").config();
const axios = require("axios");

// Test configuration
const BASE_URL = "http://localhost:3001/api";
const TEST_EMAIL = "test@example.com";
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD;
if (!process.env.TEST_USER_PASSWORD) {
  console.error("Missing TEST_USER_PASSWORD. Add to your .env file (see .env.example).");
  process.exit(1);
}

async function testCreditPurchaseEndpoints() {
  try {
    console.log("🧪 Testing Credit Purchase Endpoints...\n");

    // 1. Login to get auth token
    console.log("1. Logging in...");
    const loginResponse = await axios.post(`${BASE_URL}/auth/login`, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });

    const token = loginResponse.data.data.token;
    const headers = { Authorization: `Bearer ${token}` };

    console.log("✅ Login successful\n");

    // 2. Test credit pricing endpoint
    console.log("2. Testing credit pricing endpoint...");
    try {
      const pricingResponse = await axios.get(
        `${BASE_URL}/credit-purchases/pricing`,
        { headers }
      );
      console.log("✅ Credit pricing endpoint working");
      console.log(
        "📊 Pricing data:",
        JSON.stringify(pricingResponse.data, null, 2)
      );
    } catch (error) {
      console.log(
        "❌ Credit pricing endpoint failed:",
        error.response?.data || error.message
      );
    }
    console.log("");

    // 3. Test current usage endpoint
    console.log("3. Testing current usage endpoint...");
    try {
      const usageResponse = await axios.get(`${BASE_URL}/usage/current`, {
        headers,
      });
      console.log("✅ Current usage endpoint working");
      console.log(
        "📊 Usage data:",
        JSON.stringify(usageResponse.data, null, 2)
      );
    } catch (error) {
      console.log(
        "❌ Current usage endpoint failed:",
        error.response?.data || error.message
      );
    }
    console.log("");

    // 4. Test credit history endpoint
    console.log("4. Testing credit history endpoint...");
    try {
      const historyResponse = await axios.get(
        `${BASE_URL}/credit-purchases/history`,
        { headers }
      );
      console.log("✅ Credit history endpoint working");
      console.log(
        "📊 History data:",
        JSON.stringify(historyResponse.data, null, 2)
      );
    } catch (error) {
      console.log(
        "❌ Credit history endpoint failed:",
        error.response?.data || error.message
      );
    }
    console.log("");

    // 5. Test create checkout endpoint (without actually creating)
    console.log("5. Testing create checkout endpoint...");
    try {
      const checkoutResponse = await axios.post(
        `${BASE_URL}/credit-purchases/create-checkout`,
        {
          minutes: 100,
          description: "Test credit purchase",
          success_url: "http://localhost:3000/success",
          cancel_url: "http://localhost:3000/cancel",
        },
        { headers }
      );
      console.log("✅ Create checkout endpoint working");
      console.log(
        "📊 Checkout data:",
        JSON.stringify(checkoutResponse.data, null, 2)
      );
    } catch (error) {
      console.log(
        "❌ Create checkout endpoint failed:",
        error.response?.data || error.message
      );
    }
  } catch (error) {
    console.error("❌ Test failed:", error.message);
  }
}

// Run the test
testCreditPurchaseEndpoints();
