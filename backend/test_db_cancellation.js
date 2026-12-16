/**
 * Test Subscription Cancellation via Database Update
 * Perfect for testing frontend behavior without Stripe webhooks
 */

const mongoose = require("mongoose");
require("dotenv").config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI);

const Subscription = require("./src/models/Subscription");

async function testDatabaseCancellation() {
  try {
    console.log("🧪 Testing Database Cancellation");

    // Find your test subscription (replace with actual subscription ID)
    const subscription = await Subscription.findOne({
      status: "active",
    });

    if (!subscription) {
      console.log("❌ No active subscription found");
      console.log("💡 Make sure you have an active subscription first");
      return;
    }

    console.log("📋 Current subscription:", {
      id: subscription._id,
      status: subscription.status,
      plan_type: subscription.plan_type,
    });

    // Test 1: End-of-period cancellation
    console.log("\n🔄 Test 1: End-of-period cancellation...");
    await Subscription.findByIdAndUpdate(subscription._id, {
      status: "active",
      cancel_at_period_end: true,
      canceled_at: new Date(),
      current_period_end: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    });

    console.log("✅ Updated to: 'Cancels at period end'");
    console.log("🌐 Check frontend - should show 'Cancels Aug 8' (or similar)");

    // Wait 3 seconds
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Test 2: Immediate cancellation
    console.log("\n🔄 Test 2: Immediate cancellation...");
    await Subscription.findByIdAndUpdate(subscription._id, {
      status: "canceled",
      cancel_at_period_end: false,
      canceled_at: new Date(),
      current_period_end: new Date(),
    });

    console.log("✅ Updated to: 'Canceled'");
    console.log("🌐 Check frontend - should show 'Canceled' status");

    // Wait 3 seconds
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Test 3: Restore to active
    console.log("\n🔄 Test 3: Restore to active...");
    await Subscription.findByIdAndUpdate(subscription._id, {
      status: "active",
      cancel_at_period_end: false,
      canceled_at: null,
      current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
    });

    console.log("✅ Restored to: 'Active'");
    console.log("🌐 Check frontend - should show 'Active' status");

    console.log("\n🎯 Testing Complete!");
    console.log("📱 Check your frontend sidebar to see the status changes");
  } catch (error) {
    console.error("❌ Error:", error);
  } finally {
    mongoose.disconnect();
  }
}

// Run the test
testDatabaseCancellation();
