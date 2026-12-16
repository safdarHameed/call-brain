const Agent = require("../models/agent");
const User = require("../models/user");
const Subscription = require("../models/Subscription");
const Tool = require("../models/tool");
const CredentialService = require("../services/credentialService");
const getAgentsAdapterForAgency = require("../services/getAgentsAdapter");
const VapiToolsAdapter = require("../services/vapi/vapiToolsAdapter");
const RetellToolsAdapter = require("../services/retell/retellToolsAdapter");
const Retell = require("retell-sdk");
const UsageService = require("../services/usageService");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");
const mongoose = require("mongoose");

/**
 * Validates and extracts agent ID from provider response
 * @param {Object} agent - Agent data from provider
 * @param {string} provider - Provider name ('vapi' or 'retell')
 * @returns {string|null} - Agent ID or null if invalid
 */
function extractAgentId(agent, provider) {
  if (!agent || typeof agent !== "object") {
    return null;
  }

  if (provider === "vapi") {
    return agent.id || null;
  } else if (provider === "retell") {
    return agent.agent_id || null;
  }

  // Fallback for unknown providers
  return agent.id || agent.agent_id || null;
}

/**
 * Validates and extracts agent name from provider response
 * @param {Object} agent - Agent data from provider
 * @param {string} provider - Provider name ('vapi' or 'retell')
 * @returns {string} - Agent name or default
 */
function extractAgentName(agent, provider) {
  if (!agent || typeof agent !== "object") {
    return "Unnamed Agent";
  }

  if (provider === "vapi") {
    return agent.name || "Unnamed Agent";
  } else if (provider === "retell") {
    return agent.agent_name || agent.name || "Unnamed Agent";
  }

  // Fallback for unknown providers
  return agent.name || agent.agent_name || "Unnamed Agent";
}

/**
 * Validates provider agent data structure
 * @param {Object} agent - Agent data from provider
 * @param {string} provider - Provider name ('vapi' or 'retell')
 * @returns {Object} - Validation result { valid: boolean, errors: string[] }
 */
function validateProviderAgentData(agent, provider) {
  const errors = [];

  if (!agent || typeof agent !== "object") {
    return { valid: false, errors: ["Agent data is missing or invalid"] };
  }

  const agentId = extractAgentId(agent, provider);
  if (!agentId || typeof agentId !== "string" || agentId.trim() === "") {
    errors.push(`Agent ID is missing or invalid for ${provider} provider`);
  }

  // Name is optional (we have a default), but log if missing
  const agentName = extractAgentName(agent, provider);
  if (!agentName || agentName === "Unnamed Agent") {
    // This is a warning, not an error - we have a default
    console.warn(`Agent name is missing for agent ${agentId}, using default`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

exports.getImportableAgents = catchAsync(async (req, res, next) => {
  const { clientId } = req.params;
  const { id: agencyId, role } = req.user;

  // 1. Verify requester is an agency
  if (role !== "agency") {
    return next(
      new AppError("Only agencies can import agents for clients", 403)
    );
  }

  // 2. Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return next(new AppError("Invalid client ID format", 400));
  }

  // 3. Verify client exists and belongs to agency
  const client = await User.findOne({
    _id: clientId,
    agencyId: agencyId,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Client not found or not authorized", 404));
  }

  // 4. Get credentials and provider for the client
  const credentials = await CredentialService.getAIProviderCredentials(
    clientId
  );
  const agency = {
    provider: credentials.provider,
    apiKey: credentials.apiKey,
  };

  // 5. Fetch all agents from the provider
  const adapter = getAgentsAdapterForAgency(agency);
  const providerAgentsResult = await adapter.listAgents();

  if (!providerAgentsResult.success) {
    return next(
      new AppError(`Failed to fetch agents from ${agency.provider}`, 500)
    );
  }

  const providerAgents = providerAgentsResult.data;

  // Validate that providerAgents is an array
  if (!Array.isArray(providerAgents)) {
    return next(
      new AppError(
        `Invalid response format from ${agency.provider}. Expected array of agents.`,
        500
      )
    );
  }

  // 6. Fetch all registered agent IDs from local DB
  // We want to exclude agents that are already "claimed" by ANY client in our system
  // to avoid duplicates or conflicts.
  const registeredAgents = await Agent.find({
    provider: agency.provider,
    isActive: true,
  }).select("agentId");

  const registeredAgentIds = new Set(registeredAgents.map((a) => a.agentId));

  // 7. Filter out already registered agents and validate data
  const importableAgents = providerAgents
    .filter((agent) => {
      // Validate agent data structure
      const validation = validateProviderAgentData(agent, agency.provider);
      if (!validation.valid) {
        console.warn(
          `Skipping invalid agent data: ${validation.errors.join(", ")}`
        );
        return false;
      }

      // Extract and validate agent ID
      const agentId = extractAgentId(agent, agency.provider);
      if (!agentId) {
        console.warn("Skipping agent with missing ID");
        return false;
      }

      // Check if already registered
      return !registeredAgentIds.has(agentId);
    })
    .map((agent) => {
      // Format for frontend with validated data
      const agentId = extractAgentId(agent, agency.provider);
      const agentName = extractAgentName(agent, agency.provider);

      return {
        id: agentId,
        name: agentName,
        provider: agency.provider,
      };
    })
    .filter((agent) => agent.id !== null); // Final safety check

  return successResponse(
    res,
    { agents: importableAgents },
    "Importable agents fetched successfully"
  );
});

exports.importAgent = catchAsync(async (req, res, next) => {
  const { clientId } = req.params;
  const { agentId } = req.body;
  const { id: agencyId, role } = req.user;

  if (!agentId) {
    return next(new AppError("Agent ID is required", 400));
  }

  // 1. Verify requester is an agency
  if (role !== "agency") {
    return next(
      new AppError("Only agencies can import agents for clients", 403)
    );
  }

  // 2. Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return next(new AppError("Invalid client ID format", 400));
  }

  // 3. Verify client exists and belongs to agency
  const client = await User.findOne({
    _id: clientId,
    agencyId: agencyId,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Client not found or not authorized", 404));
  }

  // 4. Check Subscription Status
  const subscription = await Subscription.findOne({
    client_id: clientId,
    plan_type: "client_plan",
  }).sort({ createdAt: -1 });

  if (!subscription) {
    return next(
      new AppError(
        "Client has no subscription plan. Please subscribe to a plan first.",
        403
      )
    );
  }

  const validStatuses = ["active", "trialing"];
  if (!validStatuses.includes(subscription.status)) {
    return next(
      new AppError(
        `Client's subscription plan is ${subscription.status}. Please renew the plan.`,
        403
      )
    );
  }

  // 5. Check Plan Limits
  const usageCheck = await UsageService.getClientUsage(
    clientId,
    "voice_agents"
  );
  if (!usageCheck.canCreate) {
    return next(
      new AppError(
        "Client has reached their agent limit. Please upgrade the plan.",
        403
      )
    );
  }

  // 6. Get credentials
  const credentials = await CredentialService.getAIProviderCredentials(
    clientId
  );
  const agency = {
    provider: credentials.provider,
    apiKey: credentials.apiKey,
  };

  // 7. Fetch full agent details from provider
  // Note: Ownership validation is implicit - if we can fetch the agent using the agency's API key,
  // it means the agent belongs to that API key. If it doesn't belong, the provider API will return an error.
  const adapter = getAgentsAdapterForAgency(agency);

  // Use getAgent for efficient single agent retrieval
  const agentResult = await adapter.getAgent(agentId);

  if (!agentResult.success) {
    // Check error type to provide more specific messages
    // Ownership validation: If agent doesn't belong to API key, provider will return 404/403
    const error = agentResult.error;

    // Extract error message from various possible error structures
    let errorMessage = "Unknown error";
    let statusCode = 404;

    if (typeof error === "string") {
      errorMessage = error;
    } else if (error?.message) {
      errorMessage = error.message;
    } else if (error?.error?.message) {
      errorMessage = error.error.message;
    } else if (error?.response?.data?.message) {
      errorMessage = error.response.data.message;
      statusCode = error.response?.status || error.response?.statusCode || 404;
    } else if (error?.response?.status) {
      statusCode = error.response.status;
      errorMessage = error.response.data?.message || `HTTP ${statusCode}`;
    } else {
      errorMessage = JSON.stringify(error);
    }

    const errorLower = errorMessage.toLowerCase();

    // Provide specific error messages based on common error scenarios
    if (
      statusCode === 404 ||
      errorLower.includes("not found") ||
      errorLower.includes("does not exist")
    ) {
      return next(
        new AppError(
          `Agent not found or you don't have access to this agent. Please verify the agent ID and that it belongs to your ${agency.provider} account.`,
          404
        )
      );
    } else if (
      statusCode === 403 ||
      errorLower.includes("forbidden") ||
      errorLower.includes("unauthorized") ||
      errorLower.includes("access denied")
    ) {
      return next(
        new AppError(
          `Access denied. This agent does not belong to your ${agency.provider} account or your API key doesn't have permission to access it.`,
          403
        )
      );
    } else {
      return next(
        new AppError(
          `Failed to fetch agent from ${agency.provider}: ${errorMessage}`,
          statusCode >= 400 && statusCode < 600 ? statusCode : 500
        )
      );
    }
  }

  const agentData = agentResult.data;

  if (!agentData || typeof agentData !== "object") {
    return next(
      new AppError(
        "Invalid agent data received from provider. The agent may not exist or the response format is invalid.",
        404
      )
    );
  }

  // Validate provider agent data structure
  const validation = validateProviderAgentData(agentData, agency.provider);
  if (!validation.valid) {
    return next(
      new AppError(
        `Invalid agent data from ${agency.provider}: ${validation.errors.join(
          ", "
        )}`,
        400
      )
    );
  }

  // Additional ownership validation: Verify agent ID matches what we requested
  // This ensures we got the correct agent and not a different one
  const fetchedAgentId = extractAgentId(agentData, agency.provider);
  if (!fetchedAgentId || fetchedAgentId !== agentId) {
    return next(
      new AppError(
        "Agent ID mismatch. The fetched agent does not match the requested agent ID.",
        400
      )
    );
  }

  // 8. Import tools associated with the agent
  const importedToolIds = [];

  try {
    if (agency.provider === "vapi") {
      // Vapi: Extract tool IDs from agent model
      const toolIds = agentData.model?.toolIds || [];

      if (toolIds.length > 0) {
        const vapiToolsAdapter = new VapiToolsAdapter(agency.apiKey);

        for (const toolId of toolIds) {
          try {
            // Check if tool already exists in our DB
            let tool = await Tool.findOne({
              toolId: toolId,
              provider: "vapi",
              createdBy: clientId,
              isActive: true,
            });

            if (!tool) {
              // Fetch tool details from Vapi
              const toolResult = await vapiToolsAdapter.getTool(toolId);

              if (toolResult.success && toolResult.data) {
                const toolData = toolResult.data;

                // Create tool in our DB
                tool = await Tool.create({
                  toolId: toolId,
                  name:
                    toolData.function?.name ||
                    toolData.name ||
                    `Tool ${toolId}`,
                  provider: "vapi",
                  type: toolData.type || "function",
                  async: toolData.async || false,
                  function: toolData.function || {},
                  server: toolData.server || {},
                  parameters: toolData.function?.parameters || {},
                  createdBy: clientId,
                  isActive: true,
                });
              } else {
                console.warn(
                  `Failed to fetch tool ${toolId} from Vapi, skipping`
                );
                continue;
              }
            }

            // Link tool to agent
            if (!tool.linkedToAgents.includes(agentId)) {
              tool.linkedToAgents.push(agentId);
              await tool.save();
            }

            importedToolIds.push(toolId);
          } catch (toolError) {
            console.error(`Error importing tool ${toolId}:`, toolError);
            // Continue with other tools even if one fails
          }
        }
      }
    } else if (agency.provider === "retell") {
      // Retell: Extract tools from LLM
      const llmId = agentData.llm_id;

      if (llmId) {
        try {
          const retellClient = new Retell({ apiKey: agency.apiKey });
          const llm = await retellClient.llm.retrieve(llmId);

          const generalTools = llm?.general_tools || [];
          const customTools = generalTools.filter(
            (tool) => tool.type === "custom"
          );

          if (customTools.length > 0) {
            for (const toolData of customTools) {
              try {
                // Check if tool already exists in our DB by name
                let tool = await Tool.findOne({
                  name: toolData.name,
                  provider: "retell",
                  createdBy: clientId,
                  isActive: true,
                });

                if (!tool) {
                  // Create tool in our DB
                  // Generate a unique toolId for Retell (since they don't have IDs)
                  const toolId = `retell_${toolData.name}_${Date.now()}`;

                  tool = await Tool.create({
                    toolId: toolId,
                    name: toolData.name,
                    provider: "retell",
                    url: toolData.url,
                    description: toolData.description || "",
                    speak_during_execution:
                      toolData.speak_during_execution || false,
                    speak_after_execution:
                      toolData.speak_after_execution || false,
                    parameters: toolData.parameters || {},
                    execution_message_description:
                      toolData.execution_message_description || "",
                    timeout_ms: toolData.timeout_ms || 20000,
                    createdBy: clientId,
                    isActive: true,
                  });
                }

                // Link tool to agent
                if (!tool.linkedToAgents.includes(agentId)) {
                  tool.linkedToAgents.push(agentId);
                  await tool.save();
                }

                importedToolIds.push(tool.toolId);
              } catch (toolError) {
                console.error(
                  `Error importing Retell tool ${toolData.name}:`,
                  toolError
                );
                // Continue with other tools even if one fails
              }
            }
          }
        } catch (llmError) {
          console.error(`Error fetching LLM ${llmId} for tools:`, llmError);
          // Continue without tools if LLM fetch fails
        }
      }
    }
  } catch (toolsError) {
    console.error("Error importing tools:", toolsError);
    // Continue with agent import even if tools fail
  }

  // 9. Pre-check: Verify agent doesn't already exist (race condition protection)
  // This check happens right before creation to minimize the race condition window
  const existingAgent = await Agent.findOne({
    agentId: agentId,
    provider: agency.provider,
    isActive: true,
  });

  if (existingAgent) {
    // Check if it belongs to the same client
    if (existingAgent.createdBy.toString() === clientId.toString()) {
      return next(
        new AppError(
          "This agent has already been imported to this client's account.",
          400
        )
      );
    } else {
      // Agent exists but belongs to a different client
      return next(
        new AppError(
          "This agent has already been imported by another client. Each agent can only be imported once across the system.",
          400
        )
      );
    }
  }

  // 10. Create Agent in DB
  try {
    // Extract and validate agent name
    const agentName = extractAgentName(agentData, agency.provider);

    // Extract toolIds for Vapi (Retell doesn't use toolIds on agent, tools are in LLM)
    let toolIds = undefined;
    if (agency.provider === "vapi") {
      // Validate toolIds is an array if present
      if (agentData.model?.toolIds) {
        if (Array.isArray(agentData.model.toolIds)) {
          toolIds = agentData.model.toolIds;
        } else {
          console.warn("toolIds is not an array, ignoring");
        }
      }
    }

    // Extract model with validation
    let model = "gpt-4o"; // Default
    if (agency.provider === "vapi") {
      model = agentData.model?.model || agentData.model || "gpt-4o";
    } else if (agency.provider === "retell") {
      model = agentData.model || "gpt-4o";
    }

    // Extract voiceId with validation
    let voiceId = undefined;
    if (agency.provider === "vapi") {
      voiceId = agentData.voice?.voiceId || undefined;
    } else if (agency.provider === "retell") {
      voiceId = agentData.voice_id || undefined;
    }

    const newAgent = await Agent.create({
      agentId: agentId,
      name: agentName,
      provider: agency.provider,
      agentName: agency.provider === "retell" ? agentName : undefined,

      providerData: agentData,

      model: model,
      voiceId: voiceId,
      toolIds: toolIds && toolIds.length > 0 ? toolIds : undefined,

      createdBy: clientId,
      isActive: true,
      lastSyncedAt: new Date(),
    });

    return successResponse(
      res,
      {
        agent: newAgent,
        toolsImported: importedToolIds.length,
        message: `Agent imported successfully${
          importedToolIds.length > 0
            ? ` with ${importedToolIds.length} tool(s)`
            : ""
        }`,
      },
      `Agent imported successfully${
        importedToolIds.length > 0
          ? ` with ${importedToolIds.length} tool(s)`
          : ""
      }`
    );
  } catch (error) {
    console.error("Import Agent Error:", error);

    // Handle duplicate key error (MongoDB unique constraint violation)
    // This is a fallback in case the pre-check didn't catch it (race condition)
    if (error.code === 11000) {
      // Check if it's the agentId unique constraint
      if (error.keyPattern && error.keyPattern.agentId) {
        // Try to find the existing agent to provide better error message
        const existingAgent = await Agent.findOne({
          agentId: agentId,
          provider: agency.provider,
          isActive: true,
        });

        if (existingAgent) {
          if (existingAgent.createdBy.toString() === clientId.toString()) {
            return next(
              new AppError(
                "This agent has already been imported to this client's account.",
                400
              )
            );
          } else {
            return next(
              new AppError(
                "This agent has already been imported by another client. Each agent can only be imported once across the system.",
                400
              )
            );
          }
        }
      }

      // Generic duplicate error if we can't determine the specific case
      return next(
        new AppError(
          "This agent has already been imported. Please refresh the page to see the updated list.",
          400
        )
      );
    }

    return next(new AppError(`Failed to import agent: ${error.message}`, 500));
  }
});
