const Subscription = require("../models/Subscription");
const ClientPlan = require("../models/ClientPlan");
const User = require("../models/user");
const Agent = require("../models/agent");
const PhoneNumber = require("../models/phoneNumber");
const KnowledgeBase = require("../models/knowledgeBase");
const Tool = require("../models/tool");
const File = require("../models/file");
const usageService = require("../services/usageService");

// Middleware to check client plan limits
function clientPlanLimit(limitType) {
  return async (req, res, next) => {
    try {
      const user = req.user;
      if (!user || user.role !== "client") {
        return next(); // Only applies to clients
      }

      // Use smart query - only checks the specific service
      const serviceUsage = await usageService.getClientUsage(
        user._id,
        limitType
      );

      if (!serviceUsage.canCreate) {
        return res.status(403).json({
          error: serviceUsage.message,
          usage: serviceUsage,
        });
      }

      next();
    } catch (err) {
      console.error("Client plan limit middleware error:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  };
}

// Convenience functions for specific limit types
module.exports = {
  voiceAgentLimit: clientPlanLimit("voice_agents"),
  phoneNumberLimit: clientPlanLimit("phone_numbers"),
  knowledgeBaseLimit: clientPlanLimit("knowledge_bases"),
  functionLimit: clientPlanLimit("functions"),
  fileLimit: clientPlanLimit("files"),
  monthlyMinutesLimit: clientPlanLimit("monthly_minutes"), // 🆕 NEW: Monthly minutes limit
};
