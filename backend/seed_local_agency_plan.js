/**
 * Local development seed: gives an agency an active agency-plan subscription
 * so client creation is not blocked by src/middleware/subscriptionLimit.js.
 *
 * Mirrors the records normally created by the Stripe checkout webhook,
 * using placeholder Stripe ids since no Connect account exists locally.
 *
 * Usage: node seed_local_agency_plan.js [agencyEmail]
 */

require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./src/config/mongoose");
const User = require("./src/models/user");
const AgencyPlan = require("./src/models/AgencyPlan");
const Subscription = require("./src/models/Subscription");

const LOCAL_STRIPE_ACCOUNT_ID = "acct_local_dev";
const LOCAL_PLAN_NAME = "Local Dev Unlimited";
const ADMIN_EMAIL = "admin@local.test";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;
if (!process.env.SEED_ADMIN_PASSWORD) {
  console.error("Missing SEED_ADMIN_PASSWORD. Add to your .env file (see .env.example).");
  process.exit(1);
}

async function findAgency(email) {
  if (email) {
    const agency = await User.findOne({ email: email.toLowerCase(), role: "agency" });
    if (!agency) throw new Error(`No agency found with email ${email}`);
    return agency;
  }

  const agency = await User.findOne({ role: "agency" }).sort({ createdAt: -1 });
  if (!agency) {
    throw new Error("No agency exists yet. Register one at /register first.");
  }
  return agency;
}

async function findOrCreateAdmin() {
  const existing = await User.findOne({ role: "admin" });
  if (existing) return { admin: existing, created: false };

  const admin = await User.create({
    email: ADMIN_EMAIL,
    passwordHash: ADMIN_PASSWORD, // pre-save middleware hashes this
    role: "admin",
    isActive: true,
    emailVerified: true,
  });

  return { admin, created: true };
}

async function findOrCreatePlan(adminId) {
  const existing = await AgencyPlan.findOne({ name: LOCAL_PLAN_NAME });
  if (existing) return { plan: existing, created: false };

  const plan = await AgencyPlan.create({
    name: LOCAL_PLAN_NAME,
    description: "Seeded plan for local development. Not backed by Stripe.",
    limits: { max_clients: -1 },
    prices: [
      {
        interval: "month",
        amount: 0,
        stripe_price_id: "price_local_dev",
      },
    ],
    active: true,
    owner: adminId,
    stripe_account_id: LOCAL_STRIPE_ACCOUNT_ID,
    visibility: "all",
  });

  return { plan, created: true };
}

async function main() {
  await connectDB();

  const agency = await findAgency(process.argv[2]);
  const { admin, created: adminCreated } = await findOrCreateAdmin();
  const { plan, created: planCreated } = await findOrCreatePlan(admin._id);

  const existingSubscription = await Subscription.findOne({
    client_id: agency._id,
    plan_type: "agency_plan",
    status: { $in: ["active", "trialing", "past_due"] },
  });

  let subscription = existingSubscription;
  if (!subscription) {
    const periodEnd = new Date();
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);

    subscription = await Subscription.create({
      client_id: agency._id, // the agency is the subscriber
      agency_id: admin._id, // the admin owns the plan being sold
      agency_plan_id: plan._id,
      client_plan_id: null,
      plan_type: "agency_plan",
      stripe_subscription_id: `sub_local_dev_${agency._id}`,
      stripe_customer_id: `cus_local_dev_${agency._id}`,
      stripe_account_id: LOCAL_STRIPE_ACCOUNT_ID,
      status: "active",
      current_period_end: periodEnd,
    });
  }

  // Agency login is gated on a verified email, which needs a working mailer.
  let verifiedNow = false;
  if (!agency.emailVerified) {
    agency.emailVerified = true;
    agency.emailVerificationToken = null;
    await agency.save();
    verifiedNow = true;
  }

  console.log("\n--- Local seed complete ---");
  console.log(`Agency:        ${agency.email} (${agency._id})`);
  console.log(`Agency domain: ${agency.customDomain || "(none)"}`);
  console.log(`Email verified set by this script: ${verifiedNow ? "yes" : "already verified"}`);
  console.log(`Admin:         ${admin.email} ${adminCreated ? "(created, password: value of SEED_ADMIN_PASSWORD)" : "(existing)"}`);
  console.log(`Plan:          ${plan.name} ${planCreated ? "(created)" : "(existing)"}, max_clients=${plan.limits.max_clients}`);
  console.log(`Subscription:  ${subscription.status} ${existingSubscription ? "(existing)" : "(created)"}`);
  console.log("---------------------------\n");

  await mongoose.connection.close();
}

main().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
