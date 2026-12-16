const mongoose = require("mongoose");
const User = require("./src/models/user");

// Connect to MongoDB
mongoose.connect(
  process.env.MONGODB_URI || "mongodb://localhost:27017/voice-agent-platform"
);

async function testWhitelabelSettings() {
  try {
    console.log("Testing whitelabel settings...");

    // Find an agency user
    const agency = await User.findOne({ role: "agency" });
    if (!agency) {
      console.log("No agency found. Please create an agency first.");
      return;
    }

    console.log(`Testing with agency: ${agency.email}`);

    // Test data
    const testSettings = {
      favicon: "https://example.com/favicon.ico",
      websiteTitle: "My Custom Dashboard",
      loginLogo: "https://example.com/logo.png",
      brandColor: "rgba(253, 137, 57, 1)",
      customCss: ".custom-class { color: red; }",
      loaderType: "bars",
      loaderSize: "xs",
      customDomain: "test.techleapmedia.com",
    };

    // Update the agency settings
    console.log("Updating settings...");
    agency.agencySettings.branding = {
      ...agency.agencySettings.branding,
      favicon: testSettings.favicon,
      websiteTitle: testSettings.websiteTitle,
      loginLogo: testSettings.loginLogo,
      primaryColor: testSettings.brandColor,
      customCss: testSettings.customCss,
      loaderType: testSettings.loaderType,
      loaderSize: testSettings.loaderSize,
    };
    agency.customDomain = testSettings.customDomain;

    await agency.save();
    console.log("Settings saved successfully!");

    // Retrieve and verify the settings
    console.log("Retrieving settings...");
    const updatedAgency = await User.findById(agency._id);

    console.log("\n=== Current Settings ===");
    console.log("Agency ID:", updatedAgency._id);
    console.log("Favicon:", updatedAgency.agencySettings.branding.favicon);
    console.log(
      "Website Title:",
      updatedAgency.agencySettings.branding.websiteTitle
    );
    console.log("Login Logo:", updatedAgency.agencySettings.branding.loginLogo);
    console.log(
      "Brand Color:",
      updatedAgency.agencySettings.branding.primaryColor
    );
    console.log("Custom CSS:", updatedAgency.agencySettings.branding.customCss);
    console.log(
      "Loader Type:",
      updatedAgency.agencySettings.branding.loaderType
    );
    console.log(
      "Loader Size:",
      updatedAgency.agencySettings.branding.loaderSize
    );
    console.log("Custom Domain:", updatedAgency.customDomain);

    // Verify all settings match
    const allMatch =
      updatedAgency.agencySettings.branding.favicon === testSettings.favicon &&
      updatedAgency.agencySettings.branding.websiteTitle ===
        testSettings.websiteTitle &&
      updatedAgency.agencySettings.branding.loginLogo ===
        testSettings.loginLogo &&
      updatedAgency.agencySettings.branding.primaryColor ===
        testSettings.brandColor &&
      updatedAgency.agencySettings.branding.customCss ===
        testSettings.customCss &&
      updatedAgency.agencySettings.branding.loaderType ===
        testSettings.loaderType &&
      updatedAgency.agencySettings.branding.loaderSize ===
        testSettings.loaderSize &&
      updatedAgency.customDomain === testSettings.customDomain;

    if (allMatch) {
      console.log("\n✅ All settings saved and retrieved correctly!");
    } else {
      console.log("\n❌ Some settings don't match!");
    }
  } catch (error) {
    console.error("Error testing whitelabel settings:", error);
  } finally {
    mongoose.connection.close();
  }
}

testWhitelabelSettings();
