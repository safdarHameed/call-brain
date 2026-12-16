
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const mongoose = require("mongoose");
const ClientPlan = require("../models/ClientPlan");
const connectDB = require("../config/mongoose");

const updatePlanConversionRates = async () => {
  try {
    await connectDB();
    console.log("Connected to MongoDB.");

    console.log("Finding all ClientPlans...");
    const plans = await ClientPlan.find({});
    console.log(`Found ${plans.length} plans to check/update.`);

    let updatedCount = 0;
    for (const plan of plans) {
      if (plan.addon_credit_pricing && plan.addon_credit_pricing.price_per_minute) {
        const pricePerMinute = plan.addon_credit_pricing.price_per_minute;
        let newRate = 0.66;
        
        if (pricePerMinute > 0) {
          newRate = 100 / pricePerMinute;
        }

        // Update if missing or different (allowing for small floating point diffs)
        const currentRate = plan.addon_credit_pricing.conversionRate;
        
        if (!currentRate || Math.abs(currentRate - newRate) > 0.0001) {
             console.log(`Updating plan "${plan.name}" (${plan._id}):`);
             console.log(`  Price: ${pricePerMinute} cents/min`);
             console.log(`  Old Rate: ${currentRate}`);
             console.log(`  New Rate: ${newRate}`);
             
             plan.addon_credit_pricing.conversionRate = newRate;
             // We can just save, and the pre-save hook/our manual set will work
             // The pre-save hook logic is identical to this script's logic
             await plan.save();
             updatedCount++;
        }
      }
    }

    console.log(`\nSuccessfully updated ${updatedCount} ClientPlans.`);
    process.exit(0);
  } catch (error) {
    console.error("Error updating plans:", error);
    process.exit(1);
  }
};

updatePlanConversionRates();
