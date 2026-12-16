
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const mongoose = require("mongoose");
const CallLog = require("../models/callLog");
const connectDB = require("../config/mongoose");

const fixCallLogCosts = async () => {
  try {
    await connectDB();
    console.log("Connected to MongoDB.");

    console.log("Finding CallLogs with missing cost...");
    const logsToUpdate = await CallLog.find({
      $or: [{ cost: null }, { cost: { $exists: false } }],
      providerCost: { $ne: null },
    });

    console.log(`Found ${logsToUpdate.length} logs to update.`);

    let updatedCount = 0;
    for (const log of logsToUpdate) {
      log.cost = log.providerCost;
      await log.save();
      updatedCount++;
      if (updatedCount % 10 === 0) {
        process.stdout.write(`.`);
      }
    }

    console.log(`\nSuccessfully updated ${updatedCount} call logs.`);
    process.exit(0);
  } catch (error) {
    console.error("Error updating call logs:", error);
    process.exit(1);
  }
};

fixCallLogCosts();
