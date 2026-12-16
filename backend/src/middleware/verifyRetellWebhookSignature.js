const Retell = require("retell-sdk");
const Agent = require("../models/agent");
const User = require("../models/user");

function extractAgentId(payload = {}) {
  return (
    payload?.call?.agent_id ||
    payload?.call?.agentId ||
    payload?.agent_id ||
    payload?.agentId ||
    payload?.agent?.agent_id ||
    payload?.agent?.id ||
    payload?.assistant_id ||
    payload?.assistantId ||
    payload?.message?.assistant?.id ||
    null
  );
}

async function resolveRetellWebhookSecret(agentId) {
  if (!agentId) {
    return null;
  }

  const agent = await Agent.findOne({
    agentId,
    provider: "retell",
  }).populate("createdBy");

  if (!agent || !agent.createdBy) {
    return null;
  }

  const owner = agent.createdBy;

  if (
    owner.role === "agency" ||
    owner.role === "whitelabel" ||
    owner.role === "admin"
  ) {
    return owner.agencySettings?.apiKeys?.retellWebhookSecret || null;
  }

  if (owner.role === "client" && owner.agencyId) {
    const agency = await User.findById(owner.agencyId);
    return agency?.agencySettings?.apiKeys?.retellWebhookSecret || null;
  }

  return null;
}

module.exports = async function verifyRetellWebhookSignature(req, res, next) {
  try {
    const signature = req.get("x-retell-signature");

    if (!signature) {
      return res.status(400).json({
        success: false,
        error: "Missing Retell signature header",
      });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({
        success: false,
        error: "Unable to read webhook payload",
      });
    }

    const agentId = extractAgentId(req.body);
    if (!agentId) {
      return res.status(400).json({
        success: false,
        error: "Unable to determine agent from webhook payload",
      });
    }

    const webhookSecret = await resolveRetellWebhookSecret(agentId);
    if (!webhookSecret) {
      return res.status(404).json({
        success: false,
        error:
          "Retell webhook secret is required but not configured. Please configure webhook secret in agency settings.",
      });
    }

    if (typeof Retell.verify !== "function") {
      throw new Error("Retell SDK verify function is unavailable");
    }

    // Try JSON.stringify first (per Retell docs), fallback to rawBody
    const bodyString = JSON.stringify(req.body);
    const rawBody = typeof req.rawBody === "string" ? req.rawBody : null;

    let isValid = Retell.verify(bodyString, webhookSecret, signature);

    // Fallback to rawBody if JSON.stringify fails
    if (!isValid && rawBody) {
      isValid = Retell.verify(rawBody, webhookSecret, signature);
    }

    if (!isValid) {
      return res.status(401).json({
        success: false,
        error:
          "Invalid Retell webhook signature. Please verify your webhook secret is correct.",
      });
    }

    req.retellAgentId = agentId;
    next();
  } catch (error) {
    console.error("[RetellWebhook] Signature verification failed:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to verify Retell webhook",
    });
  }
};
