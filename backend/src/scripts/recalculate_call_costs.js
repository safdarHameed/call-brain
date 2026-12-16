
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const mongoose = require("mongoose");
const CallLog = require("../models/callLog");
const Subscription = require("../models/Subscription");
const ClientPlan = require("../models/ClientPlan"); // Required for population
const connectDB = require("../config/mongoose");

const recalculateCallCosts = async () => {
  try {
    await connectDB();
    console.log("Connected to MongoDB.");

    console.log("Finding all CallLogs...");
    const logs = await CallLog.find({});
    console.log(`Found ${logs.length} logs to recalculate.`);

    let updatedCount = 0;
    
    // Cache subscriptions to avoid repeated queries for same client
    const subscriptionCache = {};

    for (const log of logs) {
      if (!log.createdBy) {
        console.warn(`Skipping log ${log._id} - No createdBy field`);
        continue;
      }

      if (log.duration === null || log.duration === undefined) {
         console.warn(`Skipping log ${log._id} - No duration`);
         continue;
      }

      const clientId = log.createdBy.toString();
      let subscription = subscriptionCache[clientId];

      if (!subscription) {
        subscription = await Subscription.findOne({
          client_id: clientId,
          status: { $in: ["active", "trialing", "past_due"] },
        }).populate("client_plan_id");
        
        if (subscription) {
            subscriptionCache[clientId] = subscription;
        }
      }

      const pricePerMinuteCents =
          subscription?.client_plan_id?.addon_credit_pricing?.price_per_minute ||
          150; // Default to 150 cents if not found

      const durationMinutes = log.duration / 60;
      const newCost = durationMinutes * (pricePerMinuteCents / 100);

      const oldCost = log.cost;
      
      // Update even if similar to ensure precision, but logging change
      console.log(`Updating log ${log._id}:`);
      console.log(`  Duration: ${log.duration}s`);
      console.log(`  Plan Price: ${pricePerMinuteCents} cents/min`);
      console.log(`  Old Cost: $${oldCost}`);
      console.log(`  New Cost: $${newCost.toFixed(4)}`);

      log.cost = newCost;
      await log.save();
      updatedCount++;
    }

    console.log(`\nSuccessfully recalculated ${updatedCount} call logs.`);
    process.exit(0);
  } catch (error) {
    console.error("Error recalculating call logs:", error);
    process.exit(1);
  }
};

recalculateCallCosts();
