const { checkAvailability } = require("../services/ghl/checkAvailability");
const { bookAppointment } = require("../services/ghl/bookAppointment");
const Agent = require("../models/agent");
const User = require("../models/user");

/**
 * Helper function to get GHL settings from agent ID
 * Gets locationId from user and calendar settings from agent
 * @param {string} agentId - The agent ID from the webhook
 * @returns {Promise<{locationId: string, calendarId: string, bookingTag?: string} | null>}
 */
async function getUserGhlSettings(agentId) {
  try {
    // Find the agent by agent ID
    const agent = await Agent.findOne({ agentId: agentId }).populate(
      "createdBy"
    );

    if (!agent || !agent.createdBy) {
      console.error(`Agent ${agentId} or its creator not found`);
      return null;
    }

    const user = agent.createdBy;

    // Check if user has required GHL settings
    if (!user.locationId) {
      console.error(`User ${user._id} does not have locationId configured`);
      return null;
    }

    console.log(`Found GHL settings for agent ${agentId}:`, {
      locationId: user.locationId,
      calendarId: agent.calendarId,
      bookingTag: agent.bookingTag,
      userRole: user.role,
      userId: user._id,
    });

    return {
      locationId: user.locationId,
      // Get calendar settings from agent (per-agent configuration)
      calendarId:
        agent.calendarId ||
        process.env.DEFAULT_CAL_ID ||
        "8ubKgKZ3hel1ME4kCESG",
      bookingTag: agent.bookingTag || null,
    };
  } catch (error) {
    console.error("Error fetching GHL settings:", error);
    return null;
  }
}

/**
 * Retell AI webhook handler for tool calls
 * Handles function calls from Retell AI agents
 */
exports.handleRetellWebhook = async (req, res) => {
  console.log(
    req.body,
    "Retell Webhook Request------------------------------------------------------"
  );

  try {
    // Handle different webhook formats from Retell
    let function_calls = [];
    let agent_id = null;

    // Format 1: Direct function call (newer format)
    if (req.body.name && req.body.args) {
      function_calls = [
        {
          id: req.body.call?.call_id || "direct_call",
          function_name: req.body.name,
          parameters: req.body.args,
        },
      ];
      agent_id = req.body.call?.agent_id;
    }
    // Format 2: Function calls array (older format)
    else if (
      req.body.function_calls &&
      Array.isArray(req.body.function_calls)
    ) {
      function_calls = req.body.function_calls;
      agent_id = req.body.agent_id;
    } else {
      return res.status(400).json({ error: "Invalid webhook format" });
    }

    if (!function_calls || function_calls.length === 0) {
      return res.status(400).json({ error: "No function calls provided" });
    }

    if (!agent_id) {
      return res.status(400).json({ error: "Agent ID not found in webhook" });
    }

    const results = [];

    for (const call of function_calls) {
      const { id, function_name, parameters } = call;

      try {
        let result;

        // Handle checkAvailability function
        if (
          function_name === "checkAvailability" ||
          function_name === "check_availability"
        ) {
          const { startDate, endDate, timezone, userId } = parameters || {};

          // Get GHL settings from agent
          const ghlSettings = await getUserGhlSettings(agent_id);
          if (!ghlSettings) {
            throw new Error("Agent not found or GHL settings not configured");
          }

          // Validate & normalize date window
          let start = new Date(startDate).getTime();
          let end = new Date(endDate).getTime();

          if (!start || !end) {
            throw new Error("startDate and endDate are required");
          }

          result = await checkAvailability({
            locationId: ghlSettings.locationId,
            calendarId: ghlSettings.calendarId,
            startDate: start,
            endDate: end,
            timezone,
            userId,
          });
        }
        // Handle bookAppointment function
        else if (
          function_name === "bookAppointment" ||
          function_name === "book_appointment"
        ) {
          const {
            startTime,
            contact,
            checkFree = true,
            addTag,
            assignedUserId,
            title,
          } = parameters || {};

          // Get GHL settings from agent
          const ghlSettings = await getUserGhlSettings(agent_id);
          if (!ghlSettings) {
            throw new Error("Agent not found or GHL settings not configured");
          }

          if (!startTime || !contact) {
            throw new Error("startTime and contact are required");
          }

          // Extract phone numbers from call data
          const callData = req.body.call || {};
          const fromNumber = callData.from_number || null;
          const toNumber = callData.to_number || null;
          const callDirection = callData.direction || callData.call_type || null;

          console.log("\n📞 [BOOK APPOINTMENT] ===== Phone Number Extraction =====");
          console.log("📞 [BOOK APPOINTMENT] Call direction:", callDirection);
          console.log("📞 [BOOK APPOINTMENT] from_number:", fromNumber);
          console.log("📞 [BOOK APPOINTMENT] to_number:", toNumber);
          console.log("📞 [BOOK APPOINTMENT] Original contact.phone:", contact?.phone);

          // Create a copy of contact object to modify
          const contactWithPhone = { ...contact };

          // Check if phone is missing or is a placeholder like "customer_phone"
          const phonePlaceholders = [
            "customer_phone",
            "caller number",
            "caller",
            "my number",
            "same number",
            "this number",
          ];
          const phoneIsPlaceholder =
            !contactWithPhone.phone ||
            phonePlaceholders.some((placeholder) =>
              String(contactWithPhone.phone)
                .toLowerCase()
                .includes(placeholder.toLowerCase())
            );

          if (phoneIsPlaceholder) {
            // Determine which phone number to use based on call direction
            let callerPhoneNumber = null;

            if (callDirection === "inbound") {
              // For inbound calls, the caller is the from_number
              callerPhoneNumber = fromNumber;
              console.log(
                "📞 [BOOK APPOINTMENT] Using from_number as caller (inbound call):",
                callerPhoneNumber
              );
            } else if (callDirection === "outbound") {
              // For outbound calls, the caller (agent) called to_number (customer)
              callerPhoneNumber = toNumber;
              console.log(
                "📞 [BOOK APPOINTMENT] Using to_number as caller (outbound call):",
                callerPhoneNumber
              );
            } else {
              // Default: try from_number first, then to_number
              callerPhoneNumber = fromNumber || toNumber;
              console.log(
                "📞 [BOOK APPOINTMENT] Using default phone (from_number or to_number):",
                callerPhoneNumber
              );
            }

            if (callerPhoneNumber) {
              contactWithPhone.phone = callerPhoneNumber;
              console.log(
                "✅ [BOOK APPOINTMENT] Phone number replaced with:",
                callerPhoneNumber
              );
            } else {
              console.warn(
                "⚠️  [BOOK APPOINTMENT] No phone number available from call data"
              );
            }
          } else {
            console.log(
              "✅ [BOOK APPOINTMENT] Using provided phone number:",
              contactWithPhone.phone
            );
          }
          console.log("📞 [BOOK APPOINTMENT] Final contact.phone:", contactWithPhone.phone);
          console.log("📞 [BOOK APPOINTMENT] ===== End Phone Number Extraction =====\n");

          result = await bookAppointment({
            locationId: ghlSettings.locationId,
            calendarId: ghlSettings.calendarId,
            startTime,
            contact: contactWithPhone,
            checkFree,
            addTag: addTag || ghlSettings.bookingTag,
            assignedUserId,
            title,
          });
        } else {
          throw new Error(`Unknown function: ${function_name}`);
        }

        results.push({
          id,
          result: {
            message: result.message || "Function executed successfully",
            data: result,
          },
        });
      } catch (error) {
        console.error(`Error executing function ${function_name}:`, error);

        results.push({
          id,
          error: {
            message: error.message,
            code: error.code || "FUNCTION_EXECUTION_ERROR",
          },
        });
      }
    }

    return res.json({ results });
  } catch (error) {
    console.error("Retell webhook error:", error);
    return res.status(500).json({
      error: "Internal server error",
      message: error.message,
    });
  }
};

/**
 * Health check endpoint for Retell webhook
 */
exports.retellWebhookHealth = async (req, res) => {
  return res.json({
    status: "ok",
    service: "retell-webhook",
    timestamp: new Date().toISOString(),
  });
};
