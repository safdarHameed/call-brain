const Subscription = require("../models/Subscription");
const AgencyPlan = require("../models/AgencyPlan");
const User = require("../models/user");

// Middleware to restrict agencies from creating more clients than their plan allows
module.exports = async function agencyClientLimit(req, res, next) {
  try {
    const user = req.user;
    if (!user || user.role !== "agency") {
      return next(); // Only applies to agencies
    }

    // Find active subscription for this agency (including trialing and past_due)
    const subscription = await Subscription.findOne({
      client_id: user._id,
      status: { $in: ["active", "trialing", "past_due"] },
    });
    if (!subscription) {
      return res.status(403).json({ error: "No active subscription found." });
    }

    // Find the agency plan
    const plan = await AgencyPlan.findById(subscription.agency_plan_id);
    if (!plan) {
      return res.status(403).json({ error: "No plan found for subscription." });
    }

    // Get the max clients limit (same for all billing intervals)
    // -1 means unlimited clients
    const maxClients = plan.limits.max_clients;

    // Skip limit check if unlimited (-1)
    if (maxClients !== -1) {
      // Count current active clients for this agency
      const currentClients = await User.countDocuments({
        agencyId: user._id,
        role: "client",
        isActive: true,
      });

      const limit = maxClients || 0;
      if (currentClients >= limit) {
        return res
          .status(403)
          .json({ error: "Client limit reached for your subscription plan." });
      }
    }

    next();
  } catch (err) {
    console.error("Agency client limit middleware error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};
