                                                                                                /**
 * Controller for Agents resource.
 * All methods are placeholders for future implementation.
 */

const getAgentsAdapterForAgency = require("../services/getAgentsAdapter");
const CredentialService = require("../services/credentialService");
const { successResponse } = require("../utils/response");
const Agent = require("../models/agent");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const KnowledgeBase = require("../models/knowledgeBase");
const RetellAgentsAdapter = require("../services/retell/retellAgentsAdapter");
const VapiAgentsAdapter = require("../services/vapi/vapiAgentsAdapter");
const Tool = require("../models/tool");

/**
 * Transform provider-specific errors to user-friendly messages
 * @param {string|object} originalError - The original error from the provider                           
 * @returns {string} - User-friendly error message
 */
function transformProviderError(originalError) {
  let userFriendlyMessage = "Operation failed";

  // Handle "Assistant not found" or similar errors
  if (
    typeof originalError === "string" &&
    (originalError.toLowerCase().includes("assistant not found") ||
      originalError.toLowerCase().includes("not found"))
  ) {
    return "Agent not found or may have been deleted";
  } else if (
    typeof originalError === "object" &&
    originalError.message &&
    (originalError.message.toLowerCase().includes("assistant not found") ||
      originalError.message.toLowerCase().includes("not found"))
  ) {
    return "Agent not found or may have been deleted";
  }

  // Handle voice-related errors
  if (
    typeof originalError === "string" &&
    originalError.includes("11labs Voice")
  ) {
    return "Invalid voice ID. Please check that the voice ID exists or select a different voice.";
  } else if (
    typeof originalError === "object" &&
    originalError.message &&
    originalError.message.includes("11labs Voice")
  ) {
    return "Invalid voice ID. Please check that the voice ID exists or select a different voice.";
  } else if (
    typeof originalError === "string" &&
    originalError.toLowerCase().includes("voice")
  ) {
    return "Voice configuration error. Please check your voice settings.";
  } else if (
    typeof originalError === "object" &&
    originalError.message &&
    originalError.message.toLowerCase().includes("voice")
  ) {
    return "Voice configuration error. Please check your voice settings.";
  }

  // Add more error transformations as needed
  // Example: API rate limit errors, authentication errors, etc.

  return userFriendlyMessage;
}

exports.listAgents = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get the agency's selected provider to filter agents
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Get agents created by this user that match the agency's selected provider
  const agents = await Agent.find({
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider, // Only show agents for the currently selected provider
  })
    .populate("createdBy", "email role")
    .sort({ createdAt: -1 });

  return successResponse(
    res,
    {
      agents: agents.map((agent) => agent.toUserFormat()),
      count: agents.length,
      selectedProvider: selectedProvider, // Include selected provider in response
    },
    "Agents retrieved successfully"
  );
});

exports.getAgent = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Find agent by agentId and ensure it belongs to the authenticated user
  const agent = await Agent.findOne({
    agentId: req.params.id,
    createdBy: req.user.id,
    isActive: true,
  }).populate("createdBy", "email role");

  if (!agent) {
    return next(new AppError("Agent not found or access denied", 404));
  }

  return successResponse(
    res,
    {
      agent: agent.toUserFormat(),
    },
    "Agent retrieved successfully"
  );
});

exports.createAgent = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );

  const agency = {
    provider: credentials.provider,
    apiKey: credentials.apiKey,
  };

  const adapter = getAgentsAdapterForAgency(agency);

  // For Retell: Get tools from database if toolIds provided
  let tools = [];
  if (
    agency.provider === "retell" &&
    req.body.toolIds &&
    req.body.toolIds.length > 0
  ) {
    const Tool = require("../models/tool");

    // For built-in tools, they are created by the agency, not individual users
    // Check if user is a client (has agencyId) or agency
    const userAgencyId = req.user.agencyId || req.user.id;

    tools = await Tool.find({
      toolId: { $in: req.body.toolIds },
      createdBy: userAgencyId,
      provider: "retell",
      isActive: true,
    });
  }

  const result = await adapter.createAgent(req.body, tools);

  if (!result.success) {
    // Transform provider-specific errors to user-friendly messages
    const originalError = result.error || "Unknown error";
    let userFriendlyMessage = "Failed to create agent";
    let errorCode = "API_ERROR";

    if (result.errors) {
      // Validation errors
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          details: result.error,
        },
      });
    }

    userFriendlyMessage = transformProviderError(originalError);

    console.error(`Agent creation failed:`, originalError);

    return res.status(400).json({
      success: false,
      error: {
        code: errorCode,
        message: userFriendlyMessage,
      },
    });
  }

  // Store agent in MongoDB with fields at first level
  try {
    // Determine the agent name based on provider and payload
    const agentName = req.body.name || req.body.agentName || "Unnamed Agent";

    const agent = await Agent.create({
      agentId: result.data.id || result.data.agent_id,
      name: agentName, // Always store in name field
      provider: agency.provider,

      // Store all payload fields at first level
      agentName: agency.provider === "retell" ? agentName : req.body.agentName, // Only set agentName for Retell
      model: req.body.model,
      modelProvider: req.body.provider, // Save the AI model provider (openai, anthropic, etc.)
      temperature: req.body.temperature,
      maxTokens: req.body.maxTokens,
      firstMessage: req.body.firstMessage,
      welcomeMessageConfig: req.body.welcomeMessageConfig,
      systemPrompt: req.body.systemPrompt,
      voicemailMessage: req.body.voicemailMessage,
      endCallMessage: req.body.endCallMessage,
      toolIds: req.body.toolIds || [],
      language: req.body.language,
      postCallAnalysis:
        agency.provider === "retell" && req.body.postCallAnalysis
          ? require("../utils/retellDefaults").ensureDefaultRetellFields(
              req.body.postCallAnalysis
            )
          : req.body.postCallAnalysis,
      voiceId: req.body.voiceId,
      voiceProvider: req.body.voiceProvider || "platform", // Default to "platform" (vapi)
      backgroundSound: req.body.backgroundSound,
      backgroundSoundUrl: req.body.backgroundSoundUrl,
      inputMinCharacters: req.body.inputMinCharacters,
      punctuationBoundaries: req.body.punctuationBoundaries || [],
      webhookUrl: req.body.webhookUrl,
      calendarId: req.body.calendarId,
      bookingTag: req.body.bookingTag,
      speechSettings: req.body.speechSettings || {},
      startSpeakingPlan: req.body.startSpeakingPlan || {},
      stopSpeakingPlan: req.body.stopSpeakingPlan || {},
      interruptionPhrases: req.body.interruptionPhrases || [],
      acknowledgementPhrases: req.body.acknowledgementPhrases || [],
      silenceTimeoutSeconds: req.body.silenceTimeoutSeconds,
      maxDurationSeconds: req.body.maxDurationSeconds,
      labels: req.body.labels || [],
      customFields: req.body.customFields || {},

      providerData: result.data, // Store full provider response
      createdBy: req.user.id,
      isActive: true,
      lastSyncedAt: new Date(),
    });

    // For Retell: Update tool associations if tools were provided
    if (
      agency.provider === "retell" &&
      req.body.toolIds &&
      req.body.toolIds.length > 0
    ) {
      await Tool.updateMany(
        {
          toolId: { $in: req.body.toolIds },
          createdBy: req.user.id,
          provider: "retell",
        },
        {
          $addToSet: {
            linkedToAgents: agent.agentId,
            linkedToLLMs: result.data.response_engine?.llm_id,
          },
        }
      );
    }

    console.log(`Agent stored in DB with ID: ${agent._id}`);
  } catch (dbErr) {
    // Log DB error but still return success for API creation
    console.error("Failed to save agent to DB:", dbErr);
  }

  return successResponse(res, { agent: result.data }, "Agent created");
});

exports.updateAgent = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings first
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find agent in database and ensure it matches current provider
  const agent = await Agent.findOne({
    agentId: req.params.id,
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider, // Ensure agent matches currently selected provider
  });

  if (!agent) {
    return next(
      new AppError(
        "Agent not found, access denied, or not available for current provider",
        404
      )
    );
  }

  const agency = {
    provider: credentials.provider,
    apiKey: credentials.apiKey,
  };

  // For Retell: Get tools from database if toolIds provided
  let tools = [];
  if (
    agency.provider === "retell" &&
    req.body.toolIds &&
    req.body.toolIds.length > 0
  ) {
    // For built-in tools, they are created by the agency, not individual users
    // Check if user is a client (has agencyId) or agency
    const userAgencyId = req.user.agencyId || req.user.id;

    tools = await Tool.find({
      toolId: { $in: req.body.toolIds },
      createdBy: userAgencyId,
      provider: "retell",
      isActive: true,
    });
  }

  // Update agent via external provider
  const adapter = getAgentsAdapterForAgency(agency);
  const updatedAgentResult = await adapter.updateAgent(
    req.params.id,
    req.body,
    tools
  );

  if (!updatedAgentResult.success) {
    // Transform provider-specific errors to user-friendly messages
    const originalError = updatedAgentResult.error || "Unknown error";
    const userFriendlyMessage = transformProviderError(originalError);

    console.error(`Agent update failed:`, originalError);

    return next(new AppError(userFriendlyMessage, 400));
  }

  // Update local database record with new payload data
  try {
    // Handle name/agentName synchronization based on provider
    if (req.body.name || req.body.agentName) {
      const newName = req.body.name || req.body.agentName;
      agent.name = newName;
      if (agency.provider === "retell") {
        agent.agentName = newName; // Retell uses agentName
      }
    }

    // Update all other fields using the existing method
    agent.updateFromPayload(req.body);
    agent.providerData = updatedAgentResult.data;

    await agent.save();

    console.log(`Agent ${agent} updated in DB`);

    // For Retell: Update tool associations if tools were provided
    if (agency.provider === "retell" && req.body.toolIds !== undefined) {
      // Remove old associations for this agent
      await Tool.updateMany(
        { linkedToAgents: agent.agentId },
        {
          $pull: {
            linkedToAgents: agent.agentId,
            linkedToLLMs: updatedAgentResult.data.response_engine?.llm_id,
          },
        }
      );

      // Add new associations if toolIds provided
      if (req.body.toolIds && req.body.toolIds.length > 0) {
        await Tool.updateMany(
          {
            toolId: { $in: req.body.toolIds },
            createdBy: req.user.id,
            provider: "retell",
          },
          {
            $addToSet: {
              linkedToAgents: agent.agentId,
              linkedToLLMs: updatedAgentResult.data.response_engine?.llm_id,
            },
          }
        );
      }

      console.log(`Tool associations updated for agent ${agent.agentId}`);
    }
  } catch (dbErr) {
    console.error("Failed to update agent in DB:", dbErr);
    return next(new AppError("Failed to update agent in database", 500));
  }

  return successResponse(
    res,
    {
      agent: agent.toUserFormat(),
    },
    "Agent updated successfully"
  );
});

exports.deleteAgent = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings first
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find agent in database and ensure it belongs to the user AND matches current provider
  const agent = await Agent.findOne({
    agentId: req.params.id,
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider, // Ensure agent matches currently selected provider
  });

  if (!agent) {
    return next(
      new AppError(
        "Agent not found, access denied, or not available for current provider",
        404
      )
    );
  }

  const agency = {
    provider: credentials.provider,
    apiKey: credentials.apiKey,
  };

  // Delete from external provider
  const adapter = getAgentsAdapterForAgency(agency);

  try {
    const deleteResult = await adapter.deleteAgent(req.params.id);

    if (!deleteResult.success) {
      console.error(
        `Failed to delete agent ${req.params.id}:`,
        deleteResult.error
      );
      // Use transformProviderError to get user-friendly message
      const userFriendlyMessage = transformProviderError(deleteResult.error);
      return next(new AppError(userFriendlyMessage, 400));
    }

    console.log(`Agent ${req.params.id} successfully deleted`);
  } catch (adapterError) {
    console.error(`Error calling adapter for agent deletion:`, adapterError);
    return next(new AppError(`Error communicating with service provider`, 500));
  }

  // Soft delete in local database (mark as inactive)
  try {
    agent.isActive = false;
    agent.lastUpdated = new Date();
    await agent.save();

    console.log(`Agent ${agent.agentId} marked as deleted in DB`);
  } catch (dbErr) {
    console.error("Failed to update agent status in DB:", dbErr);
    return next(new AppError("Failed to update agent status in database", 500));
  }

  // Cleanup: Remove this agent ID from all structured outputs' assistantIds
  try {
    const StructuredOutput = require("../models/structuredOutput");
    const result = await StructuredOutput.updateMany(
      { assistantIds: agent.agentId },
      { $pull: { assistantIds: agent.agentId } }
    );
    
    if (result.modifiedCount > 0) {
      console.log(
        `Removed agent ${agent.agentId} from ${result.modifiedCount} structured output(s)`
      );
    }
  } catch (cleanupErr) {
    console.error("Failed to cleanup structured outputs:", cleanupErr);
    // Don't fail the deletion if cleanup fails, just log it
  }

  return successResponse(res, {}, "Agent deleted successfully");
});

exports.assignKnowledgeBase = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  const { agentId, knowledgeBaseId } = req.params;

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find agent and ensure it belongs to the user and matches current provider
  const agent = await Agent.findOne({
    agentId: agentId,
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider,
  });

  if (!agent) {
    return next(
      new AppError(
        "Agent not found, access denied, or not available for current provider",
        404
      )
    );
  }

  // Find knowledge base and ensure it belongs to the user and matches current provider
  const knowledgeBase = await KnowledgeBase.findOne({
    kbId: knowledgeBaseId,
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider,
  });

  if (!knowledgeBase) {
    return next(
      new AppError(
        "Knowledge base not found, access denied, or not available for current provider",
        404
      )
    );
  }

  // Check if knowledge base is already assigned to this agent
  if (knowledgeBase.linkedToAgents.includes(agentId)) {
    return next(
      new AppError("Knowledge base is already assigned to this agent", 400)
    );
  }

  try {
    if (selectedProvider === "retell") {
      // For Retell: Use the knowledge base adapter to assign KB to LLM
      const RetellKnowledgeBaseAdapter = require("../services/retell/retellKnowledgeBaseAdapter");
      const kbAdapter = new RetellKnowledgeBaseAdapter(credentials.apiKey);

      // Get the agent's LLM ID from provider data
      const llmId = agent.providerData?.response_engine?.llm_id;
      if (!llmId) {
        return next(new AppError("Agent LLM configuration not found", 400));
      }

      // Use the proper Retell KB assignment method
      const assignResult = await kbAdapter.assignKnowledgeBaseToLLM(
        llmId,
        knowledgeBaseId
      );
      if (!assignResult.success) {
        return next(
          new AppError(
            transformProviderError(assignResult.error),
            400
          )
        );
      }

      // Update knowledge base tracking
      knowledgeBase.addToAgent(agentId);
      knowledgeBase.addToLLM(llmId);
      await knowledgeBase.save();

      // Update agent's knowledgeBaseIds
      const currentKBIds = agent.knowledgeBaseIds || [];
      if (!currentKBIds.includes(knowledgeBaseId)) {
        agent.knowledgeBaseIds = [...currentKBIds, knowledgeBaseId];
        agent.lastUpdated = new Date();
        await agent.save();
      }
    } else if (selectedProvider === "vapi") {
      // For VAPI: Add knowledge base tool ID to agent's toolIds
      const adapter = new VapiAgentsAdapter(credentials.apiKey);

      // Get current toolIds and add the knowledge base tool ID
      const currentToolIds = agent.toolIds || [];
      const updatedToolIds = [...currentToolIds, knowledgeBaseId];

      // Update agent with new toolIds
      const updatePayload = {
        toolIds: updatedToolIds,
      };

      const updateResult = await adapter.updateAgent(agentId, updatePayload);
      if (!updateResult.success) {
        return next(
          new AppError(
            transformProviderError(updateResult.error),
            400
          )
        );
      }

      // Update local agent record
      agent.toolIds = updatedToolIds;
      agent.lastUpdated = new Date();
      await agent.save();

      // Update knowledge base tracking
      knowledgeBase.addToAgent(agentId);
      await knowledgeBase.save();

      // Update agent's knowledgeBaseIds
      const currentKBIds = agent.knowledgeBaseIds || [];
      if (!currentKBIds.includes(knowledgeBaseId)) {
        agent.knowledgeBaseIds = [...currentKBIds, knowledgeBaseId];
      }
    } else {
      return next(new AppError(`Unsupported provider`, 400));
    }

    return successResponse(
      res,
      {
        agent: agent.toUserFormat(),
        knowledgeBase: knowledgeBase.toUserFormat(),
      },
      `Knowledge base assigned to agent successfully`
    );
  } catch (error) {
    console.error(`Error assigning knowledge base to agent:`, error);
    return next(
      new AppError(`Failed to assign knowledge base: ${error.message}`, 500)
    );
  }
});

exports.unassignKnowledgeBase = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  const { agentId, knowledgeBaseId } = req.params;

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find agent and ensure it belongs to the user and matches current provider
  const agent = await Agent.findOne({
    agentId: agentId,
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider,
  });

  if (!agent) {
    return next(
      new AppError(
        "Agent not found, access denied, or not available for current provider",
        404
      )
    );
  }

  // Find knowledge base and ensure it belongs to the user and matches current provider
  const knowledgeBase = await KnowledgeBase.findOne({
    kbId: knowledgeBaseId,
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider,
  });

  if (!knowledgeBase) {
    return next(
      new AppError(
        "Knowledge base not found, access denied, or not available for current provider",
        404
      )
    );
  }

  // Check if knowledge base is actually assigned to this agent
  if (!knowledgeBase.linkedToAgents.includes(agentId)) {
    return next(
      new AppError("Knowledge base is not assigned to this agent", 400)
    );
  }

  try {
    if (selectedProvider === "retell") {
      // For Retell: Use the knowledge base adapter to unassign KB from LLM
      const RetellKnowledgeBaseAdapter = require("../services/retell/retellKnowledgeBaseAdapter");
      const kbAdapter = new RetellKnowledgeBaseAdapter(credentials.apiKey);

      // Get the agent's LLM ID from provider data
      const llmId = agent.providerData?.response_engine?.llm_id;
      if (!llmId) {
        return next(new AppError("Agent LLM configuration not found", 400));
      }

      // Use the proper Retell KB unassignment method
      const unassignResult = await kbAdapter.unassignKnowledgeBaseFromLLM(
        llmId,
        knowledgeBaseId
      );
      if (!unassignResult.success) {
        return next(
          new AppError(
             transformProviderError(unassignResult.error),
            400
          )
        );
      }

      // Update knowledge base tracking
      knowledgeBase.removeFromAgent(agentId);
      knowledgeBase.removeFromLLM(llmId);
      await knowledgeBase.save();

      // Update agent's knowledgeBaseIds
      const currentKBIds = agent.knowledgeBaseIds || [];
      agent.knowledgeBaseIds = currentKBIds.filter(
        (id) => id !== knowledgeBaseId
      );
      agent.lastUpdated = new Date();
      await agent.save();
    } else if (selectedProvider === "vapi") {
      // For VAPI: Remove knowledge base tool ID from agent's toolIds
      const adapter = new VapiAgentsAdapter(credentials.apiKey);

      // Get current toolIds and remove the knowledge base tool ID
      const currentToolIds = agent.toolIds || [];
      const updatedToolIds = currentToolIds.filter(
        (toolId) => toolId !== knowledgeBaseId
      );

      // Update agent with new toolIds
      const updatePayload = {
        toolIds: updatedToolIds,
      };

      const updateResult = await adapter.updateAgent(agentId, updatePayload);
      if (!updateResult.success) {
        return next(
          new AppError(
            transformProviderError(updateResult.error),
            400
          )
        );
      }

      // Update local agent record
      agent.toolIds = updatedToolIds;
      agent.lastUpdated = new Date();
      await agent.save();

      // Update knowledge base tracking
      knowledgeBase.removeFromAgent(agentId);
      await knowledgeBase.save();

      // Update agent's knowledgeBaseIds
      const currentKBIds = agent.knowledgeBaseIds || [];
      agent.knowledgeBaseIds = currentKBIds.filter(
        (id) => id !== knowledgeBaseId
      );
    } else {
      return next(new AppError(`Unsupported provider`, 400));
    }

    return successResponse(
      res,
      {
        agent: agent.toUserFormat(),
        knowledgeBase: knowledgeBase.toUserFormat(),
      },
      `Knowledge base unassigned from agent successfully`
    );
  } catch (error) {
    console.error(`Error unassigning knowledge base from agent:`, error);
    return next(
      new AppError(`Failed to unassign knowledge base: ${error.message}`, 500)
    );
  }
});

exports.listAgentKnowledgeBases = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  const { agentId } = req.params;

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find agent and ensure it belongs to the user and matches current provider
  const agent = await Agent.findOne({
    agentId: agentId,
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider,
  });

  if (!agent) {
    return next(
      new AppError(
        "Agent not found, access denied, or not available for current provider",
        404
      )
    );
  }

  // Find all knowledge bases linked to this agent
  const knowledgeBases = await KnowledgeBase.find({
    linkedToAgents: agentId,
    createdBy: req.user.id,
    isActive: true,
    provider: selectedProvider,
  }).sort({ createdAt: -1 });

  return successResponse(
    res,
    {
      agent: {
        id: agent.agentId,
        name: agent.displayName,
        provider: agent.provider,
      },
      knowledgeBases: knowledgeBases.map((kb) => kb.toUserFormat()),
      count: knowledgeBases.length,
    },
    "Agent knowledge bases retrieved successfully"
  );
});
