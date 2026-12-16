/**
 * Controller for Function Tools resource.
 * Database-driven approach for both Vapi and Retell tools.
 */
const VapiToolsAdapter = require("../services/vapi/vapiToolsAdapter");
const CredentialService = require("../services/credentialService");
const RetellAIAgentsAdapter = require("../services/retell/retellAgentsAdapter");
const Tool = require("../models/tool");
const { successResponse } = require("../utils/response");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { v4: uuidv4 } = require("uuid");

exports.listFunctions = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Determine agency ID based on user role
  let agencyId;
  if (req.user.role === "agency") {
    agencyId = req.user.id;
  } else if (req.user.role === "client") {
    agencyId = req.user.agencyId;
  } else {
    return next(new AppError("Invalid user role for accessing functions", 403));
  }

  // Get all tools (user-created + built-in) in a single query
  // For clients, built-in tools are created by their agency
  const userAgencyId = req.user.agencyId || req.user.id;

  const tools = await Tool.find({
    $or: [
      // User-created tools
      {
        createdBy: req.user.id,
        provider: selectedProvider,
        isActive: true,
      },
      // Built-in tools for the agency (or user if they are the agency)
      {
        createdBy: userAgencyId,
        provider: selectedProvider,
        isActive: true,
        isBuiltIn: true,
      },
    ],
  })
    .populate("createdBy", "email role")
    .sort({ createdAt: -1 });

  // Separate counts for response
  const userToolsCount = tools.filter(
    (tool) => tool.createdBy._id.toString() === req.user.id
  ).length;
  const builtInToolsCount = tools.filter((tool) => tool.isBuiltIn).length;

  return successResponse(
    res,
    {
      tools: tools.map((tool) => tool.toUserFormat()),
      count: tools.length,
      selectedProvider: selectedProvider,
      userToolsCount: userToolsCount,
      builtInToolsCount: builtInToolsCount,
    },
    "Function tools retrieved successfully"
  );
});

exports.getFunction = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find tool by ID and ensure it belongs to the user and matches current provider
  const tool = await Tool.findOne({
    toolId: req.params.id,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  }).populate("createdBy", "email role");

  if (!tool) {
    return next(new AppError("Function tool not found or access denied", 404));
  }

  return successResponse(
    res,
    { tool: tool.toUserFormat() },
    "Function tool retrieved successfully"
  );
});

exports.createFunction = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const provider = credentials.provider;

  // Generate unique tool ID
  const toolId = uuidv4();

  if (provider === "retell") {
    // Retell: Check for global name uniqueness
    const existingTool = await Tool.findOne({
      name: req.body.name,
      provider: "retell",
      isActive: true,
    });

    if (existingTool) {
      return next(new AppError("Function name is already taken", 400));
    }

    // Retell: Store tool in database only (no LLM interaction yet)
    const tool = await Tool.create({
      toolId,
      name: req.body.name,
      provider: "retell",
      url: req.body.url,
      description: req.body.description,
      speak_during_execution: req.body.speak_during_execution || false,
      speak_after_execution: req.body.speak_after_execution || false,
      execution_message_description: req.body.execution_message_description,
      timeout_ms: req.body.timeout_ms || 10000,
      parameters: req.body.parameters,
      createdBy: req.user.id,
    });

    return successResponse(
      res,
      { tool: tool.toUserFormat() },
      "Function tool created successfully (Retell)"
    );
  } else if (provider === "vapi") {
    // Vapi: Create function tool via API and store in database
    // Hardcode type to "function" since this endpoint is for functions only
    const vapiPayload = {
      ...req.body,
      type: "function", // Always function type for this endpoint
    };

    console.log(vapiPayload);

    const adapter = new VapiToolsAdapter(credentials.apiKey);
    const result = await adapter.createTool(vapiPayload);

    if (!result.success) {
      return next(
        new AppError(
          result.errors ||
          result.error ||
          "Failed to create function tool (Vapi)",
          400
        )
      );
    }

    // Store tool in database with Vapi ID
    const tool = await Tool.create({
      toolId: result.data.id, // Use Vapi's generated ID
      name: req.body.function?.name || req.body.name,
      provider: "vapi",
      type: "function", // Always function type
      async: req.body.async,
      function: req.body.function,
      server: req.body.server,
      parameters: req.body.function?.parameters,
      createdBy: req.user.id,
    });

    return successResponse(
      res,
      { tool: tool.toUserFormat() },
      "Function tool created successfully (Vapi)"
    );
  } else {
    return next(new AppError(`Unsupported provider: ${provider}`, 400));
  }
});

exports.updateFunction = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find tool in database and ensure it belongs to the user
  const tool = await Tool.findOne({
    toolId: req.params.id,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  });

  console.log(tool, "tool found in db");

  if (!tool) {
    return next(new AppError("Function tool not found or access denied", 404));
  }

  if (selectedProvider === "retell") {
    // Retell: Check for global name uniqueness if name is being updated
    if (req.body.name && req.body.name !== tool.name) {
      const existingTool = await Tool.findOne({
        name: req.body.name,
        provider: "retell",
        isActive: true,
        toolId: { $ne: tool.toolId }, // Exclude current tool
      });

      if (existingTool) {
        return next(new AppError("Function name is already taken", 400));
      }
    }

    // Retell: Update tool in database only
    tool.updateFromPayload(req.body);
    await tool.save();

    // Auto-update all agents using this function
    const agentsAdapter = new RetellAIAgentsAdapter(credentials.apiKey);
    const agentUpdateResult = await agentsAdapter.updateAgentsWithFunction(
      tool.toolId,
      req.user.id
    );

    if (!agentUpdateResult.success) {
      console.error("Failed to update agents:", agentUpdateResult.error);
      // Don't fail the function update, just log the error
    }

    const responseMessage =
      agentUpdateResult.results && agentUpdateResult.results.length > 0
        ? `Function updated successfully. ${agentUpdateResult.message}`
        : "Function updated successfully (Retell)";

    return successResponse(
      res,
      {
        tool: tool.toUserFormat(),
        agentUpdates: agentUpdateResult.results || [],
      },
      responseMessage
    );
  } else if (selectedProvider === "vapi") {
    // Define the regex pattern for function names
    const functionNamePattern = /^[a-zA-Z0-9_-]{1,64}$/;

    // Validate the function name before making the API call
    if (!functionNamePattern.test(req.body.function.name)) {
      return next(
        new AppError(
          "Function name must contain only letters, numbers, underscores, or hyphens (max 64 characters)",
          400
        )
      );
    }


    // Validate the URL protocol
    if (req.body.server && req.body.server.url) {
      const url = req.body.server.url;
      const validProtocols = ['https://', 'wss://'];
      const hasValidProtocol = validProtocols.some(protocol => url.startsWith(protocol));

      if (!hasValidProtocol) {
        return next(
          new AppError(
            "URL must use a secure protocol (https:// or wss://)",
            400
          )
        );
      }
    }

    // Vapi: Update tool via API and in database
    const adapter = new VapiToolsAdapter(credentials.apiKey);
    const result = await adapter.updateTool(tool.toolId, req.body);
    console.log(result);

    if (!result.success) {
      return next(
        new AppError(
          result.errors ||
          result.error ||
          "Failed to update function tool (Vapi)",
          400
        )
      );
    }

    // Update tool in database
    tool.updateFromPayload(req.body);
    await tool.save();

    return successResponse(
      res,
      { tool: tool.toUserFormat() },
      "Function tool updated successfully (Vapi)"
    );
  } else {
    return next(new AppError(`Unsupported provider: ${selectedProvider}`, 400));
  }
});

exports.deleteFunction = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find tool in database and ensure it belongs to the user
  const tool = await Tool.findOne({
    toolId: req.params.id,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  });

  if (!tool) {
    return next(new AppError("Function tool not found or access denied", 404));
  }

  if (selectedProvider === "retell") {
    // Retell: Remove tool from connected agents and LLMs, then soft delete

    // Get all agents that have this tool linked
    const Agent = require("../models/agent");
    const linkedAgents = await Agent.find({
      toolIds: tool.toolId,
      createdBy: req.user.id,
      provider: "retell",
      isActive: true,
    });

    // Update each linked agent to remove this tool
    const getAgentsAdapterForAgency = require("../services/getAgentsAdapter");
    const agency = {
      provider: credentials.provider,
      apiKey: credentials.apiKey,
    };
    const adapter = getAgentsAdapterForAgency(agency);

    for (const agent of linkedAgents) {
      try {
        // Remove tool from agent's toolIds
        const updatedToolIds = agent.toolIds.filter((id) => id !== tool.toolId);

        // Get remaining active tools for this agent
        const remainingTools = await Tool.find({
          toolId: { $in: updatedToolIds },
          createdBy: req.user.id,
          provider: "retell",
          isActive: true,
        });

        // Update agent with remaining tools - explicitly pass toolIds to trigger LLM update
        const updateResult = await adapter.updateAgent(
          agent.agentId,
          {
            toolIds: updatedToolIds,
          },
          remainingTools
        );

        if (updateResult.success) {
          // Update agent in database
          agent.toolIds = updatedToolIds;
          await agent.save();

          console.log(
            `Removed tool ${tool.toolId} from agent ${agent.agentId}`
          );
        } else {
          console.error(
            `Failed to update agent ${agent.agentId}:`,
            updateResult.error
          );
        }
      } catch (error) {
        console.error(`Error updating agent ${agent.agentId}:`, error);
      }
    }

    // Soft delete tool in database
    tool.isActive = false;
    tool.lastUpdated = new Date();
    // Clear associations
    tool.linkedToAgents = [];
    tool.linkedToLLMs = [];
    await tool.save();

    return successResponse(
      res,
      {
        removedFromAgents: linkedAgents.length,
        affectedAgents: linkedAgents.map((a) => a.agentId),
      },
      "Function tool deleted successfully (Retell)"
    );
  } else if (selectedProvider === "vapi") {
    // Vapi: Remove tool from connected agents, delete via API, then soft delete

    // Get all agents that have this tool linked
    const Agent = require("../models/agent");
    const linkedAgents = await Agent.find({
      toolIds: tool.toolId,
      createdBy: req.user.id,
      provider: "vapi",
      isActive: true,
    });

    // Update each linked agent to remove this tool
    const getAgentsAdapterForAgency = require("../services/getAgentsAdapter");
    const agency = {
      provider: credentials.provider,
      apiKey: credentials.apiKey,
    };
    const adapter = getAgentsAdapterForAgency(agency);

    for (const agent of linkedAgents) {
      try {
        // Remove tool from agent's toolIds
        const updatedToolIds = agent.toolIds.filter((id) => id !== tool.toolId);

        // Update agent with remaining tools
        const updateResult = await adapter.updateAgent(agent.agentId, {
          toolIds: updatedToolIds,
        });

        if (updateResult.success) {
          // Update agent in database
          agent.toolIds = updatedToolIds;
          await agent.save();

          console.log(
            `Removed tool ${tool.toolId} from Vapi agent ${agent.agentId}`
          );
        } else {
          console.error(
            `Failed to update Vapi agent ${agent.agentId}:`,
            updateResult.error
          );
        }
      } catch (error) {
        console.error(`Error updating Vapi agent ${agent.agentId}:`, error);
      }
    }

    // Delete tool via Vapi API
    const vapiAdapter = new VapiToolsAdapter(credentials.apiKey);
    const result = await vapiAdapter.deleteTool(tool.toolId);

    if (!result.success) {
      return next(
        new AppError(
          result.error || "Failed to delete function tool (Vapi)",
          400
        )
      );
    }

    // Soft delete in database
    tool.isActive = false;
    tool.lastUpdated = new Date();
    // Clear associations
    tool.linkedToAgents = [];
    tool.linkedToLLMs = [];
    await tool.save();

    return successResponse(
      res,
      {
        removedFromAgents: linkedAgents.length,
        affectedAgents: linkedAgents.map((a) => a.agentId),
      },
      "Function tool deleted successfully (Vapi)"
    );
  } else {
    return next(new AppError(`Unsupported provider: ${selectedProvider}`, 400));
  }
});
