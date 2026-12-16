const StructuredOutput = require("../models/structuredOutput");
const Agent = require("../models/agent");
const VapiStructuredOutputsAdapter = require("../services/vapi/vapiStructuredOutputsAdapter");
const CredentialService = require("../services/credentialService");
const catchAsync = require("../utils/catchAsync");

/**
 * List all structured outputs for the authenticated user
 * GET /api/v1/structured-outputs
 */
exports.listStructuredOutputs = catchAsync(async (req, res) => {
  const structuredOutputs = await StructuredOutput.find({
    createdBy: req.user.id,
  }).sort({ createdAt: -1 });

  // Filter out deleted/invalid assistant IDs from each structured output
  const userAgents = await Agent.find({
    createdBy: req.user.id,
    provider: "vapi",
    isActive: true,
  }).select("agentId");

  const validAgentIds = new Set(userAgents.map(agent => agent.agentId));

  const cleanedOutputs = structuredOutputs.map((so) => {
    const output = so.toUserFormat();
    // Filter out invalid/deleted assistant IDs
    output.assistantIds = (output.assistantIds || []).filter(id => 
      validAgentIds.has(id)
    );
    return output;
  });

  return res.json({
    success: true,
    data: cleanedOutputs,
  });
});

/**
 * Get a single structured output
 * GET /api/v1/structured-outputs/:id
 */
exports.getStructuredOutput = catchAsync(async (req, res) => {
  const structuredOutput = await StructuredOutput.findOne({
    _id: req.params.id,
    createdBy: req.user.id,
  });

  if (!structuredOutput) {
    return res.status(404).json({
      success: false,
      error: "Structured output not found",
    });
  }

  // Filter out deleted/invalid assistant IDs
  const userAgents = await Agent.find({
    createdBy: req.user.id,
    provider: "vapi",
    isActive: true,
  }).select("agentId");

  const validAgentIds = new Set(userAgents.map(agent => agent.agentId));
  const output = structuredOutput.toUserFormat();
  output.assistantIds = (output.assistantIds || []).filter(id => 
    validAgentIds.has(id)
  );

  return res.json({
    success: true,
    data: output,
  });
});

/**
 * Create a new structured output
 * POST /api/v1/structured-outputs
 */
exports.createStructuredOutput = catchAsync(async (req, res) => {
  const { name, schema, description, ghlFieldMappings, assistantIds } = req.body;

  if (!name || !schema) {
    return res.status(400).json({
      success: false,
      error: "Name and schema are required",
    });
  }

  // VAPI supports both simple schemas (e.g., {type: "string"}) and object schemas with properties
  // Validate that schema has a type
  if (!schema.type) {
    return res.status(400).json({
      success: false,
      error: "Schema must have a type",
    });
  }

  let cleanedSchema = schema;

  // If it's an object type schema, validate and clean properties
  if (schema.type === "object") {
    if (!schema.properties || typeof schema.properties !== "object" || Object.keys(schema.properties).length === 0) {
      return res.status(400).json({
        success: false,
        error: "Object schema must have at least one property",
      });
    }

    // Clean and validate each property
    const cleanedProperties = {};
    for (const [key, prop] of Object.entries(schema.properties)) {
      if (!prop || typeof prop !== "object") {
        continue; // Skip invalid properties
      }

      // Only include valid JSON Schema property fields
      const cleanedProp = {
        type: prop.type,
      };

      // Include optional fields only if they have values
      if (prop.description) cleanedProp.description = prop.description;
      if (prop.enum && Array.isArray(prop.enum) && prop.enum.length > 0) {
        cleanedProp.enum = prop.enum;
      }
      if (prop.items && typeof prop.items === "object") {
        cleanedProp.items = prop.items;
      }
      if (prop.properties && typeof prop.properties === "object") {
        cleanedProp.properties = prop.properties;
      }

      cleanedProperties[key] = cleanedProp;
    }

    if (Object.keys(cleanedProperties).length === 0) {
      return res.status(400).json({
        success: false,
        error: "Schema must have at least one valid property",
      });
    }

    // Create cleaned schema
    cleanedSchema = {
      type: "object",
      properties: cleanedProperties,
    };

    // Only include required if it exists and is not empty
    if (schema.required && Array.isArray(schema.required) && schema.required.length > 0) {
      cleanedSchema.required = schema.required;
    }
  } else {
    // For non-object schemas (string, number, boolean, etc.), clean simple schema
    cleanedSchema = {
      type: schema.type,
    };
    if (schema.description) cleanedSchema.description = schema.description;
    if (schema.enum && Array.isArray(schema.enum) && schema.enum.length > 0) {
      cleanedSchema.enum = schema.enum;
    }
    if (schema.items && typeof schema.items === "object") {
      cleanedSchema.items = schema.items;
    }
  }

  // Get VAPI API key from user credentials
  const credentials = await CredentialService.getAIProviderCredentials(req.user.id);
  
  if (credentials.provider !== "vapi") {
    return res.status(400).json({
      success: false,
      error: "Structured outputs are only available for VAPI providers",
    });
  }
  
  const apiKey = credentials.apiKey;
  if (!apiKey) {
    return res.status(500).json({
      success: false,
      error: "VAPI API key not configured",
    });
  }

  // Log the schema being sent for debugging
  console.log("[Structured Output Controller] Creating structured output:");
  console.log("  Name:", name);
  console.log("  Original Schema:", JSON.stringify(schema, null, 2));
  console.log("  Cleaned Schema:", JSON.stringify(cleanedSchema, null, 2));

  // Validate assistantIds if provided - must be array of strings
  let validatedAssistantIds = assistantIds && Array.isArray(assistantIds) 
    ? assistantIds.filter(id => typeof id === "string" && id.trim().length > 0)
    : [];

  // Verify that all assistant IDs belong to the user and exist in the database
  if (validatedAssistantIds.length > 0) {
    const userAgents = await Agent.find({
      createdBy: req.user.id,
      agentId: { $in: validatedAssistantIds },
      provider: "vapi",
      isActive: true,
    }).select("agentId");

    const validAgentIds = userAgents.map(agent => agent.agentId);
    const invalidIds = validatedAssistantIds.filter(id => !validAgentIds.includes(id));

    if (invalidIds.length > 0) {
      return res.status(400).json({
        success: false,
        error: `The following assistant IDs do not exist or cannot be accessed: ${invalidIds.join(", ")}. Please ensure you select valid VAPI assistants.`,
      });
    }

    // Use only the validated agent IDs
    validatedAssistantIds = validAgentIds;
  }

  // Create structured output in VAPI
  const adapter = new VapiStructuredOutputsAdapter(apiKey);
  const vapiResult = await adapter.createStructuredOutput({
    name,
    schema: cleanedSchema,
    description: description || undefined,
    assistantIds: validatedAssistantIds.length > 0 ? validatedAssistantIds : undefined,
  });

  if (!vapiResult.success) {
    console.error("[Structured Output Controller] VAPI error:", vapiResult.error);
    return res.status(400).json({
      success: false,
      error: vapiResult.error || "Failed to create structured output in VAPI",
    });
  }

  const vapiId = vapiResult.data?.id || vapiResult.data?._id;

  if (!vapiId) {
    return res.status(500).json({
      success: false,
      error: "Failed to retrieve structured output ID from VAPI",
    });
  }

  // Save to database
  const structuredOutput = await StructuredOutput.create({
    name,
    vapiStructuredOutputId: vapiId,
    schema,
    ghlFieldMappings: ghlFieldMappings || [],
    assistantIds: validatedAssistantIds,
    createdBy: req.user.id,
    provider: "vapi",
  });

  return res.status(201).json({
    success: true,
    data: structuredOutput.toUserFormat(),
  });
});

/**
 * Update a structured output
 * PATCH /api/v1/structured-outputs/:id
 */
exports.updateStructuredOutput = catchAsync(async (req, res) => {
  const structuredOutput = await StructuredOutput.findOne({
    _id: req.params.id,
    createdBy: req.user.id,
  });

  if (!structuredOutput) {
    return res.status(404).json({
      success: false,
      error: "Structured output not found",
    });
  }

  const { name, schema, ghlFieldMappings, assistantIds, description } = req.body;

  // Get VAPI API key for updates
  const credentials = await CredentialService.getAIProviderCredentials(req.user.id);
  
  if (credentials.provider !== "vapi") {
    return res.status(400).json({
      success: false,
      error: "Structured outputs are only available for VAPI providers",
    });
  }
  
  const apiKey = credentials.apiKey;

  // Update in VAPI if name, schema, description, or assistantIds changed
  if (name || schema || description !== undefined || assistantIds !== undefined) {
    if (apiKey) {
      const adapter = new VapiStructuredOutputsAdapter(apiKey);
      const updateData = {};
      if (name) updateData.name = name;
      if (schema) updateData.schema = schema;
      if (description !== undefined) updateData.description = description;
      
      // Validate and update assistantIds
      let validatedAssistantIds = assistantIds !== undefined && Array.isArray(assistantIds)
        ? assistantIds.filter(id => typeof id === "string" && id.trim().length > 0)
        : undefined;
      
      // Verify that all assistant IDs belong to the user and exist in the database
      if (validatedAssistantIds !== undefined && validatedAssistantIds.length > 0) {
        const userAgents = await Agent.find({
          createdBy: req.user.id,
          agentId: { $in: validatedAssistantIds },
          provider: "vapi",
          isActive: true,
        }).select("agentId");

        const validAgentIds = userAgents.map(agent => agent.agentId);
        const invalidIds = validatedAssistantIds.filter(id => !validAgentIds.includes(id));

        if (invalidIds.length > 0) {
          return res.status(400).json({
            success: false,
            error: `The following assistant IDs do not exist or cannot be accessed: ${invalidIds.join(", ")}. Please ensure you select valid VAPI assistants.`,
          });
        }

        // Use only the validated agent IDs
        validatedAssistantIds = validAgentIds;
        updateData.assistantIds = validatedAssistantIds;
      } else if (validatedAssistantIds !== undefined) {
        // Empty array means remove all assistant assignments
        updateData.assistantIds = [];
      }

      const vapiResult = await adapter.updateStructuredOutput(
        structuredOutput.vapiStructuredOutputId,
        updateData
      );

      if (!vapiResult.success) {
        return res.status(400).json({
          success: false,
          error: vapiResult.error || "Failed to update structured output in VAPI",
        });
      }

      // Update local fields
      if (name) structuredOutput.name = name;
      if (schema) structuredOutput.schema = schema;
      if (validatedAssistantIds !== undefined) {
        structuredOutput.assistantIds = validatedAssistantIds;
      }
    }
  }

  // Always clean up invalid/deleted assistant IDs, even if assistantIds wasn't in the update
  if (assistantIds === undefined) {
    const userAgents = await Agent.find({
      createdBy: req.user.id,
      provider: "vapi",
      isActive: true,
    }).select("agentId");

    const validAgentIds = new Set(userAgents.map(agent => agent.agentId));
    const currentAssistantIds = structuredOutput.assistantIds || [];
    const cleanedAssistantIds = currentAssistantIds.filter(id => 
      validAgentIds.has(id)
    );

    // If we removed any invalid IDs, update the database
    if (cleanedAssistantIds.length !== currentAssistantIds.length) {
      structuredOutput.assistantIds = cleanedAssistantIds;
      console.log(
        `Cleaned up ${currentAssistantIds.length - cleanedAssistantIds.length} invalid assistant ID(s) from structured output ${structuredOutput._id}`
      );
    }
  }

  // Update GHL field mappings
  if (ghlFieldMappings !== undefined) {
    structuredOutput.ghlFieldMappings = ghlFieldMappings;
  }

  await structuredOutput.save();

  return res.json({
    success: true,
    data: structuredOutput.toUserFormat(),
  });
});

/**
 * Delete a structured output
 * DELETE /api/v1/structured-outputs/:id
 */
exports.deleteStructuredOutput = catchAsync(async (req, res) => {
  const structuredOutput = await StructuredOutput.findOne({
    _id: req.params.id,
    createdBy: req.user.id,
  });

  if (!structuredOutput) {
    return res.status(404).json({
      success: false,
      error: "Structured output not found",
    });
  }

  // Delete from VAPI
  const credentials = await CredentialService.getAIProviderCredentials(req.user.id);
  
  if (credentials.provider === "vapi" && credentials.apiKey) {
    const adapter = new VapiStructuredOutputsAdapter(credentials.apiKey);
    await adapter.deleteStructuredOutput(structuredOutput.vapiStructuredOutputId);
  }

  // Delete from database
  await StructuredOutput.deleteOne({ _id: req.params.id });

  return res.json({
    success: true,
    message: "Structured output deleted successfully",
  });
});

