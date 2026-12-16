/**
 * Local development seed: creates a client user attached to an agency.
 *
 * The agency UI requires picking a GHL location for `locationId`, which is
 * unavailable without a GoHighLevel connection, so this writes the record
 * directly with a placeholder location.
 *
 * Usage: node seed_local_client.js [clientEmail] [agencyEmail]
 */

require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./src/config/mongoose");
const User = require("./src/models/user");

const DEFAULT_CLIENT_EMAIL = "client@local.test";
const DEFAULT_CLIENT_PASSWORD = process.env.SEED_CLIENT_PASSWORD;
if (!process.env.SEED_CLIENT_PASSWORD) {
  console.error("Missing SEED_CLIENT_PASSWORD. Add to your .env file (see .env.example).");
  process.exit(1);
}
const DEFAULT_LOCATION_ID = "loc_local_dev_001";

async function findAgency(email) {
  const query = email
    ? { email: email.toLowerCase(), role: "agency" }
    : { role: "agency" };

  const agency = await User.findOne(query).sort({ createdAt: -1 });
  if (!agency) {
    throw new Error(
      email ? `No agency found with email ${email}` : "No agency exists yet."
    );
  }
  return agency;
}

async function main() {
  await connectDB();

  const clientEmail = (process.argv[2] || DEFAULT_CLIENT_EMAIL).toLowerCase();
  const agency = await findAgency(process.argv[3]);

  const existing = await User.findOne({ email: clientEmail });
  if (existing) {
    throw new Error(
      `${clientEmail} already exists (role: ${existing.role}). Pass a different email.`
    );
  }

  // A client inherits the voice provider from its agency.
  const agentProvider = agency.agencySettings?.selectedProvider || "retell";

  const client = await User.create({
    email: clientEmail,
    passwordHash: DEFAULT_CLIENT_PASSWORD, // pre-save middleware hashes this
    role: "client",
    agencyId: agency._id,
    locationId: DEFAULT_LOCATION_ID,
    agentProvider,
    isActive: true,
    emailVerified: true,
  });

  const loginDomain = agency.customDomain || "localhost";

  console.log("\n--- Client created ---");
  console.log(`Email:         ${client.email}`);
  console.log("Password:      value of SEED_CLIENT_PASSWORD in .env");
  console.log(`Agency:        ${agency.email} (${agency._id})`);
  console.log(`Provider:      ${agentProvider}${agency.agencySettings?.selectedProvider ? "" : " (agency has none set, defaulted)"}`);
  console.log(`Location ID:   ${client.locationId} (placeholder, not a real GHL location)`);
  console.log(`Log in at:     http://${loginDomain}:<frontend-port>/login`);
  console.log("----------------------\n");

  await mongoose.connection.close();
}

main().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
