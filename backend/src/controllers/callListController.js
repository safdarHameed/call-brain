const Agent = require("../models/agent");
const VapiCallListAdapter = require("../services/vapi/vapiCallListAdapter");
const RetellCallListAdapter = require("../services/retell/retellCallListAdapter");
const AppError = require("../utils/AppError");
const CredentialService = require("../services/credentialService");
const User = require("../models/user");
const Subscription = require("../models/Subscription");

/**
 * GET /call-list/:agentId
 * Returns the call list for the specified agent, if the agent is owned by the requesting user.
 */
exports.getCallList = async (req, res, next) => {
  try {
    const { agentId } = req.params;
    const userId = req.user.id;

    if (!agentId) {
      return res
        .status(400)
        .json({ success: false, error: "agentId is required" });
    }

    // Get provider and API key from credentials
    const credentials = await CredentialService.getAIProviderCredentials(
      userId
    );
    const selectedProvider = credentials.provider;
    const apiKey = credentials.apiKey;

    // Find agent and check ownership and provider match
    const agent = await Agent.findOne({
      agentId,
      createdBy: userId,
      provider: selectedProvider,
    }).populate("createdBy");
    if (!agent) {
      return res.status(403).json({
        success: false,
        error:
          "Forbidden: Agent not found, not owned by user, or does not match selected provider",
      });
    }

    // Get price_per_minute from user's subscription for cost calculation
    let pricePerMinute = 150; // Default $1.50 per minute (in cents)
    try {
      const owner = agent.createdBy;
      if (owner && owner.role === "client") {
        // Find active subscription for this client
        const subscription = await Subscription.findOne({
          client_id: owner._id,
          status: { $in: ["active", "trialing", "past_due"] },
          plan_type: "client_plan",
        }).populate("client_plan_id");
        
        if (subscription?.client_plan_id?.addon_credit_pricing?.price_per_minute) {
          pricePerMinute = subscription.client_plan_id.addon_credit_pricing.price_per_minute;
        }
      }
      // Note: For agency/whitelabel users, we use default pricing
      // They can set custom pricing per client through client plans
    } catch (error) {
      console.warn("Failed to get price_per_minute, using default:", error.message);
    }

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: `${selectedProvider} API key not found`,
      });
    }

    let result;
    let calls = [];

    // Handle different providers
    if (selectedProvider === "vapi") {
      const vapiAdapter = new VapiCallListAdapter(apiKey);
      result = await vapiAdapter.listCallsByAgent(agentId);

      // Transform VAPI response
      if (result.success && Array.isArray(result.data)) {
        calls = result.data.map((call) => {
          // Extract phone numbers with fallback to "N/A"
          const assistantPhoneNumber =
            call.assistantPhoneNumber ||
            call.assistantNumber ||
            call.participants?.assistant?.phoneNumber ||
            "N/A";
          const customerPhoneNumber =
            call.customerPhoneNumber ||
            call.customerNumber ||
            call.participants?.customer?.phoneNumber ||
            "N/A";
          // Calculate duration in seconds if possible
          let duration = null;
          if (call.startedAt && call.endedAt) {
            duration =
              (new Date(call.endedAt) - new Date(call.startedAt)) / 1000;
          }

          // Determine call direction for VAPI
          let callDirection = "Unknown";
          if (call.direction) {
            callDirection = call.direction.charAt(0).toUpperCase() + call.direction.slice(1);
          } else if (call.type) {
            // Some VAPI responses use 'type' field
            if (call.type === "inbound" || call.type === "inbound_call") {
              callDirection = "Inbound";
            } else if (call.type === "outbound" || call.type === "outbound_call") {
              callDirection = "Outbound";
            } else {
              callDirection = call.type.charAt(0).toUpperCase() + call.type.slice(1);
            }
          }

          // Calculate cost based on duration and price_per_minute
          // Duration is in seconds, convert to minutes (pro-rata), then multiply by price_per_minute (in cents), then convert to dollars
          let calculatedCost = null;
          if (duration && duration > 0) {
            const minutes = duration / 60; // Pro-rata minutes (e.g., 9 seconds = 0.15 minutes)
            calculatedCost = (minutes * pricePerMinute) / 100; // Convert cents to dollars
          }

          return {
            callId: call.id,
            assistantId: call.assistantId,
            assistantPhoneNumber,
            customerPhoneNumber,
            callDirection,
            endedReason: call.endedReason || "N/A",
            successEvaluation: call.analysis?.successEvaluation ?? "N/A",
            startTime: call.startedAt,
            duration,
            cost: calculatedCost,
            transcript: call.transcript ?? "",
            messages: call.messages ?? [],
            recording: {
              mono:
                call.recordingUrl ||
                call.artifact?.recording?.mono?.combinedUrl ||
                null,
              stereo:
                call.stereoRecordingUrl ||
                call.artifact?.recording?.stereoUrl ||
                null,
              assistant: call.artifact?.recording?.mono?.assistantUrl || null,
              customer: call.artifact?.recording?.mono?.customerUrl || null,
            },
          };
        });
      }
    } else if (selectedProvider === "retell") {
      const retellAdapter = new RetellCallListAdapter(apiKey);
      result = await retellAdapter.listCallsByAgent(agentId);

      // Transform Retell response
      if (result.success && Array.isArray(result.data)) {
        calls = result.data.map((call) => {
          // Determine call direction FIRST (needed to correctly assign phone numbers)
          // Retell provides 'direction' field: "inbound" or "outbound"
          // Also check 'call_type' as fallback: "web_call", "phone_call", etc.
          let callDirection = "Unknown";
          let isInbound = false;
          let isOutbound = false;
          
          if (call.direction) {
            // Use direction field if available (most reliable)
            const directionLower = call.direction.toLowerCase();
            callDirection = call.direction.charAt(0).toUpperCase() + call.direction.slice(1);
            isInbound = directionLower === "inbound";
            isOutbound = directionLower === "outbound";
          } else if (call.call_type) {
            // Fallback to call_type
            const callTypeLower = call.call_type.toLowerCase();
            if (callTypeLower === "inbound" || callTypeLower === "inbound_call") {
              callDirection = "Inbound";
              isInbound = true;
            } else if (callTypeLower === "outbound" || callTypeLower === "outbound_call") {
              callDirection = "Outbound";
              isOutbound = true;
            } else if (callTypeLower === "web_call") {
              callDirection = "Web Call";
            } else if (callTypeLower === "phone_call") {
              // Phone calls could be either, but we'll show as "Phone Call"
              callDirection = "Phone Call";
            } else {
              callDirection = call.call_type.charAt(0).toUpperCase() + call.call_type.slice(1);
            }
          }

          // Extract phone numbers based on call direction
          // Inbound: from_number = customer, to_number = assistant
          // Outbound: from_number = assistant, to_number = customer
          let assistantPhoneNumber = "N/A";
          let customerPhoneNumber = "N/A";
          
          if (isInbound) {
            // Inbound: customer calls us
            customerPhoneNumber = call.from_number || "N/A";
            assistantPhoneNumber = call.to_number || "N/A";
          } else if (isOutbound) {
            // Outbound: we call customer
            assistantPhoneNumber = call.from_number || "N/A";
            customerPhoneNumber = call.to_number || "N/A";
          } else {
            // Unknown direction: try to infer or use defaults
            // For web calls or unknown, we can't reliably determine, so use original mapping
            assistantPhoneNumber = call.from_number || "N/A";
            customerPhoneNumber = call.to_number || "N/A";
          }

          // Calculate duration from duration_ms
          let duration = null;
          if (call.duration_ms) {
            duration = call.duration_ms / 1000; // Convert ms to seconds
          }

          // Extract transcript
          let transcript = "";
          if (call.transcript) {
            transcript = call.transcript;
          } else if (Array.isArray(call.transcript_object)) {
            // Fallback to transcript_object if available
            transcript = call.transcript_object
              .map((entry) => `${entry.role}: ${entry.content}`)
              .join("\n");
          }

          // Calculate cost based on duration and price_per_minute
          // Duration is in seconds, convert to minutes (pro-rata), then multiply by price_per_minute (in cents), then convert to dollars
          let calculatedCost = null;
          if (duration && duration > 0) {
            const minutes = duration / 60; // Pro-rata minutes (e.g., 9 seconds = 0.15 minutes)
            calculatedCost = (minutes * pricePerMinute) / 100; // Convert cents to dollars
          }

          return {
            callId: call.call_id,
            assistantId: call.agent_id,
            assistantPhoneNumber,
            customerPhoneNumber,
            callDirection,
            endedReason: call.disconnection_reason || "N/A",
            successEvaluation:
              call.call_analysis?.call_successful !== undefined
                ? String(call.call_analysis.call_successful)
                : "N/A",
            startTime: call.start_timestamp
              ? new Date(call.start_timestamp).toISOString()
              : null,
            duration,
            cost: calculatedCost,
            transcript,
            messages: (call.transcript_with_tool_calls || call.transcript_object || []).map((msg) => {
              // Transform Retell message format to CallMessage format
              // Retell: { role: "agent" | "user", content: "...", words: [...] }
              // Expected: { role: "bot" | "user", message: "...", time: number }
              
              // Get time from first word's start time, or use 0 as fallback
              const time = msg.words && msg.words.length > 0 
                ? Math.floor(msg.words[0].start || 0) 
                : 0;
              
              return {
                role: msg.role === "agent" ? "bot" : "user",
                message: msg.content || "",
                time: time,
              };
            }),
            recording: {
              mono: call.recording_url || null,
              stereo: call.recording_multi_channel_url || null,
              assistant: null, // Retell doesn't provide separate agent channel URL
              customer: null, // Retell doesn't provide separate customer channel URL
            },
          };
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        error: "Unsupported provider for call list",
      });
    }

    return res.json({ success: result.success, calls, error: result.error });
  } catch (error) {
    next(error);
  }
};
