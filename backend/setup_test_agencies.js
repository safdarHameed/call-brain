require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./src/models/user");

if (!process.env.SEED_TEST_AGENCY_PASSWORD) {
  console.error("Missing SEED_TEST_AGENCY_PASSWORD. Add to your .env file (see .env.example).");
  process.exit(1);
}
const TEST_AGENCY_PASSWORD = process.env.SEED_TEST_AGENCY_PASSWORD;

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI);

async function setupTestAgencies() {
  try {
    console.log("Setting up test agencies with custom domains...");

    // Test Agency 1
    const agency1Data = {
      email: "agency1@test.com",
      passwordHash: await bcrypt.hash(TEST_AGENCY_PASSWORD, 10),
      role: "agency",
      customDomain: "agency1.local",
      isActive: true,
      emailVerified: true,
      agencySettings: {
        selectedProvider: "vapi",
        apiKeys: {
          vapiApiKey: "test_vapi_key_1",
          retellApiKey: null,
        },
        isConfigured: true,
        branding: {
          companyName: "Test Agency 1",
          logo: "https://via.placeholder.com/150x50/3B82F6/FFFFFF?text=Agency1",
          primaryColor: "#3B82F6",
          secondaryColor: "#1F2937",
          theme: "light",
        },
      },
      stripeAccountId: "acct_test_agency1",
      stripeAccountStatus: "enabled",
      stripeChargesEnabled: true,
      stripePayoutsEnabled: true,
    };

    // Test Agency 2
    const agency2Data = {
      email: "agency2@test.com",
      passwordHash: await bcrypt.hash(TEST_AGENCY_PASSWORD, 10),
      role: "agency",
      customDomain: "agency2.local",
      isActive: true,
      emailVerified: true,
      agencySettings: {
        selectedProvider: "retell",
        apiKeys: {
          vapiApiKey: null,
          retellApiKey: "test_retell_key_2",
        },
        isConfigured: true,
        branding: {
          companyName: "Test Agency 2",
          logo: "https://via.placeholder.com/150x50/10B981/FFFFFF?text=Agency2",
          primaryColor: "#10B981",
          secondaryColor: "#064E3B",
          theme: "dark",
        },
      },
      stripeAccountId: "acct_test_agency2",
      stripeAccountStatus: "enabled",
      stripeChargesEnabled: true,
      stripePayoutsEnabled: true,
    };

    // Check if agencies already exist
    const existingAgency1 = await User.findOne({
      customDomain: "agency1.local",
    });
    const existingAgency2 = await User.findOne({
      customDomain: "agency2.local",
    });

    if (existingAgency1) {
      console.log("Agency 1 already exists, updating...");
      await User.findOneAndUpdate(
        { customDomain: "agency1.local" },
        agency1Data,
        { new: true }
      );
    } else {
      console.log("Creating Agency 1...");
      await User.create(agency1Data);
    }

    if (existingAgency2) {
      console.log("Agency 2 already exists, updating...");
      await User.findOneAndUpdate(
        { customDomain: "agency2.local" },
        agency2Data,
        { new: true }
      );
    } else {
      console.log("Creating Agency 2...");
      await User.create(agency2Data);
    }

    console.log("✅ Test agencies setup completed!");
    console.log("\n📋 Test Domains:");
    console.log("  - http://agency1.local:3000 (Agency 1 - Blue theme)");
    console.log("  - http://agency2.local:3000 (Agency 2 - Green theme)");
    console.log("\n🔧 To test locally:");
    console.log("  1. Add to /etc/hosts:");
    console.log("     127.0.0.1 agency1.local");
    console.log("     127.0.0.1 agency2.local");
    console.log("  2. Start server on 0.0.0.0:3000");
    console.log("  3. Visit the URLs above");
  } catch (error) {
    console.error("❌ Error setting up test agencies:", error);
  } finally {
    await mongoose.disconnect();
  }
}

// Run the setup
setupTestAgencies();
