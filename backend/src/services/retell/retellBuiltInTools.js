/**
 * Built-in Retell AI Tools Service
 * Creates predefined tools for appointment booking functionality
 */

const Tool = require("../../models/tool");
const { v4: uuidv4 } = require("uuid");

/**
 * Get the webhook base URL for tool endpoints
 * @returns {string} Base URL for webhook endpoints
 */
function getWebhookBaseUrl() {
  const baseUrl =
    process.env.WEBHOOK_BASE_URL ||
    process.env.BASE_URL ||
    "https://your-domain.com";
  return `${baseUrl}/api/v1/retell/webhook`;
}

/**
 * Create built-in Retell tools for appointment booking
 * @param {string} userId - The user ID who owns these tools
 * @returns {Promise<Array>} Array of created tools
 */
async function createBuiltInRetellTools(userId) {
  try {
    const webhookUrl = getWebhookBaseUrl();

    // 1. Check Availability Tool
    const checkAvailabilityTool = {
      toolId: `retell_check_availability_${uuidv4()}`,
      name: "checkAvailability",
      provider: "retell",
      url: webhookUrl,
      description:
        "Check available appointment slots for a given date range. Use {{current_time}} to get the current date and time for accurate date calculations.",
      speak_during_execution: false,
      speak_after_execution: true,
      execution_message_description:
        "Let me check the available appointment slots for you.",
      timeout_ms: 30000, // 30 seconds
      parameters: {
        type: "object",
        properties: {
          startDate: {
            type: "string",
            format: "date-time",
            description:
              "Start date for availability check (ISO 8601 format). Use {{current_time}} to reference the current date and time when calculating relative dates.",
          },
          endDate: {
            type: "string",
            format: "date-time",
            description:
              "End date for availability check (ISO 8601 format). Use {{current_time}} to reference the current date and time when calculating relative dates.",
          },
          timezone: {
            type: "string",
            description:
              "Timezone for the appointment (e.g., 'America/New_York')",
            default: "UTC",
          },
          userId: {
            type: "string",
            description:
              "Specific user ID to check availability for (optional)",
          },
        },
        required: ["startDate", "endDate"],
      },
      isBuiltIn: true,
      createdBy: userId,
      isActive: true,
      linkedToLLMs: [],
      linkedToAgents: [],
    };

    // 2. Book Appointment Tool
    const bookAppointmentTool = {
      toolId: `retell_book_appointment_${uuidv4()}`,
      name: "bookAppointment",
      provider: "retell",
      url: webhookUrl,
      description:
        "Book an appointment for a customer. Use {{current_time}} to get the current date and time for accurate appointment scheduling.",
      speak_during_execution: false,
      speak_after_execution: true,
      execution_message_description:
        "I'll book that appointment for you right away.",
      timeout_ms: 45000, // 45 seconds
      parameters: {
        type: "object",
        properties: {
          startTime: {
            type: "string",
            format: "date-time",
            description:
              "Appointment start time (ISO 8601 format). Use {{current_time}} to reference the current date and time when calculating appointment times.",
          },
          contact: {
            type: "object",
            properties: {
              phone: {
                type: "string",
                description:
                  "Customer phone number (required). If the phone number is not identified or the customer wants to use their own phone number (the number they are calling from), use the placeholder 'customer_phone' instead of the actual number. The system will automatically extract and use the actual phone number from the call data based on the call direction (for inbound calls, use the caller's number; for outbound calls, use the number being called). If 'customer_phone' is used, it will be replaced with the actual phone number from the call context.",
              },
              name: {
                type: "string",
                description: "Customer name (optional)",
              },
              email: {
                type: "string",
                format: "email",
                description: "Customer email (optional)",
              },
              timezone: {
                type: "string",
                description: "Customer timezone (optional)",
              },
            },
            required: ["phone"],
          },
          checkFree: {
            type: "boolean",
            description:
              "Whether to verify the slot is still available before booking",
            default: true,
          },
          addTag: {
            type: "string",
            description: "Tag to add to the contact (optional)",
          },
          assignedUserId: {
            type: "string",
            description: "User ID to assign the appointment to (optional)",
          },
          title: {
            type: "string",
            description: "Custom title for the appointment (optional)",
          },
        },
        required: ["startTime", "contact"],
      },
      isBuiltIn: true,
      createdBy: userId,
      isActive: true,
      linkedToLLMs: [],
      linkedToAgents: [],
    };

    // Check if tools already exist for this user
    const existingTools = await Tool.find({
      createdBy: userId,
      provider: "retell",
      isBuiltIn: true,
      name: { $in: ["checkAvailability", "bookAppointment"] },
    });

    const createdTools = [];

    // Create checkAvailability tool if it doesn't exist
    const existingCheckTool = existingTools.find(
      (t) => t.name === "checkAvailability"
    );
    if (!existingCheckTool) {
      const checkTool = new Tool(checkAvailabilityTool);
      await checkTool.save();
      createdTools.push(checkTool);
      console.log(
        `Created built-in Retell tool: checkAvailability for user ${userId}`
      );
    } else {
      createdTools.push(existingCheckTool);
    }

    // Create bookAppointment tool if it doesn't exist
    const existingBookTool = existingTools.find(
      (t) => t.name === "bookAppointment"
    );
    if (!existingBookTool) {
      const bookTool = new Tool(bookAppointmentTool);
      await bookTool.save();
      createdTools.push(bookTool);
      console.log(
        `Created built-in Retell tool: bookAppointment for user ${userId}`
      );
    } else {
      createdTools.push(existingBookTool);
    }

    return createdTools;
  } catch (error) {
    console.error("Error creating built-in Retell tools:", error);
    throw error;
  }
}

/**
 * Get all built-in Retell tools for a user
 * @param {string} userId - The user ID
 * @returns {Promise<Array>} Array of built-in tools
 */
async function getBuiltInRetellTools(userId) {
  try {
    const tools = await Tool.find({
      createdBy: userId,
      provider: "retell",
      isBuiltIn: true,
      isActive: true,
    });

    return tools.map((tool) => tool.toUserFormat());
  } catch (error) {
    console.error("Error fetching built-in Retell tools:", error);
    throw error;
  }
}

/**
 * Update built-in tools when user adds Retell API key
 * This should be called when a user first adds their Retell API key
 * @param {string} userId - The user ID
 * @returns {Promise<Array>} Array of created/updated tools
 */
async function initializeRetellToolsForUser(userId) {
  try {
    console.log(`Initializing built-in Retell tools for user: ${userId}`);
    return await createBuiltInRetellTools(userId);
  } catch (error) {
    console.error(
      `Failed to initialize Retell tools for user ${userId}:`,
      error
    );
    throw error;
  }
}

module.exports = {
  createBuiltInRetellTools,
  getBuiltInRetellTools,
  initializeRetellToolsForUser,
};
