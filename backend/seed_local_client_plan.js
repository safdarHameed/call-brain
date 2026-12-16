/**
 * Local development seed: gives a client an active client-plan subscription so
 * src/middleware/clientPlanLimit.js allows creating agents, phone numbers,
 * knowledge bases, functions and files.
 *
 * Mirrors the records normally created by the Stripe checkout webhook,
 * using placeholder Stripe ids since no Connect account exists locally.
 *
 * Note: limits use large finite numbers rather than -1. UsageService computes
 * `canCreate` as `Math.max(0, limit - used) > 0`, so -1 blocks everything.
 *
 * Usage: node seed_local_client_plan.js [clientEmail]
 */

require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./src/config/mongoose");
const User = require("./src/models/user");
const ClientPlan = require("./src/models/ClientPlan");
const Subscription = require("./src/models/Subscription");
const ClientUsage = require("./src/models/ClientUsage");

const DEFAULT_CLIENT_EMAIL = "client@local.test";
const LOCAL_STRIPE_ACCOUNT_ID = "acct_local_dev";
const LOCAL_PLAN_NAME = "Local Dev Client Plan";

const LOCAL_LIMITS = {
  voice_agents: 100,
  phone_numbers: 100,
  knowledge_bases: 100,
  functions: 100,
  files: 1000,
  monthly_minutes: 100000,
};

async function findClient(email) {
  const client = await User.findOne({
    email: (email || DEFAULT_CLIENT_EMAIL).toLowerCase(),
    role: "client",
  });

  if (!client) {
    throw new Error(
      `No client found with email ${email || DEFAULT_CLIENT_EMAIL}`
    );
  }
  return client;
}

async function findOrCreatePlan(agencyId) {
  const existing = await ClientPlan.findOne({
    name: LOCAL_PLAN_NAME,
    agency_id: agencyId,
  });

  if (existing) {
    // Keep limits in sync if the script's values changed.
    existing.limits = LOCAL_LIMITS;
    await existing.save();
    return { plan: existing, created: false };
  }

  const plan = await ClientPlan.create({
    agency_id: agencyId,
    name: LOCAL_PLAN_NAME,
    description: "Seeded plan for local development. Not backed by Stripe.",
    limits: LOCAL_LIMITS,
    addon_credit_pricing: {
      price_per_minute: 150,
      currency: "usd",
    },
    prices: [
      {
        interval: "month",
        amount: 0,
        stripe_price_id: "price_local_dev_client",
      },
    ],
    active: true,
    stripe_account_id: LOCAL_STRIPE_ACCOUNT_ID,
    visibility: "all",
  });

  return { plan, created: true };
}

async function main() {
  await connectDB();

  const client = await findClient(process.argv[2]);

  const agency = await User.findById(client.agencyId);
  if (!agency) {
    throw new Error(`Client ${client.email} has no valid agency.`);
  }

  const { plan, created: planCreated } = await findOrCreatePlan(agency._id);

  let subscription = await Subscription.findOne({
    client_id: client._id,
    plan_type: "client_plan",
    status: { $in: ["active", "trialing", "past_due"] },
  });

  const subscriptionExisted = !!subscription;
  if (!subscription) {
    const periodEnd = new Date();
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);

    subscription = await Subscription.create({
      client_id: client._id, // the client is the subscriber
      agency_id: agency._id, // the agency owns the plan being sold
      client_plan_id: plan._id,
      agency_plan_id: null,
      plan_type: "client_plan",
      stripe_subscription_id: `sub_local_dev_${client._id}`,
      stripe_customer_id: `cus_local_dev_${client._id}`,
      stripe_account_id: LOCAL_STRIPE_ACCOUNT_ID,
      status: "active",
      current_period_end: periodEnd,
    });
  } else if (String(subscription.client_plan_id) !== String(plan._id)) {
    subscription.client_plan_id = plan._id;
    await subscription.save();
  }

  // Usage record drives the minutes gauge; limits are read off the subscription.
  const billingPeriod = ClientUsage.getCurrentBillingPeriod();
  const usage = await ClientUsage.getOrCreateUsage(
    client._id,
    agency._id,
    billingPeriod
  );

  if (usage.monthly_plan.minutes_limit !== LOCAL_LIMITS.monthly_minutes) {
    usage.updatePlanLimits(plan._id, LOCAL_LIMITS.monthly_minutes);
    await usage.save();
  }

  console.log("\n--- Client plan seed complete ---");
  console.log(`Client:        ${client.email} (${client._id})`);
  console.log(`Agency:        ${agency.email}`);
  console.log(`Plan:          ${plan.name} ${planCreated ? "(created)" : "(existing, limits synced)"}`);
  console.log(`Subscription:  ${subscription.status} ${subscriptionExisted ? "(existing)" : "(created)"}`);
  console.log(`Usage period:  ${billingPeriod}, minutes limit ${usage.monthly_plan.minutes_limit}`);
  console.log("Limits:");
  for (const [key, value] of Object.entries(LOCAL_LIMITS)) {
    console.log(`  ${key.padEnd(16)} ${value}`);
  }
  console.log("---------------------------------\n");

  await mongoose.connection.close();
}

main().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
