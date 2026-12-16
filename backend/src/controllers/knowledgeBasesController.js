const VapiToolsAdapter = require("../services/vapi/vapiToolsAdapter");
const RetellKnowledgeBaseAdapter = require("../services/retell/retellKnowledgeBaseAdapter");
const CredentialService = require("../services/credentialService");
const KnowledgeBase = require("../models/knowledgeBase");
const File = require("../models/file");
const { successResponse } = require("../utils/response");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { v4: uuidv4 } = require("uuid");
const fs = require("fs");

exports.listKnowledgeBases = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Get knowledge bases from database filtered by user and current provider
  const knowledgeBases = await KnowledgeBase.find({
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  })
    .populate("createdBy", "email role")
    .sort({ createdAt: -1 });
  console.log(knowledgeBases.toString());
  return successResponse(
    res,
    {
      knowledgeBases: knowledgeBases.map((kb) => kb.toUserFormat()),
      count: knowledgeBases.length,
      selectedProvider: selectedProvider,
    },
    "Knowledge bases retrieved successfully"
  );
});

exports.getKnowledgeBase = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find knowledge base by ID and ensure it belongs to the user and matches current provider
  const knowledgeBase = await KnowledgeBase.findOne({
    kbId: req.params.id,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  }).populate("createdBy", "email role");

  if (!knowledgeBase) {
    return next(new AppError("Knowledge base not found or access denied", 404));
  }

  // For Retell, always attempt to retrieve fresh data from Retell API
  if (selectedProvider === "retell") {
    try {
      const adapter = new RetellKnowledgeBaseAdapter(credentials.apiKey);
      const result = await adapter.retrieveKnowledgeBase(knowledgeBase.kbId);

      if (result.success && result.data) {
        const retellData = result.data;

        // Update cache in DB with latest values
        knowledgeBase.status = retellData.status || knowledgeBase.status;
        knowledgeBase.sources =
          retellData.knowledge_base_sources || knowledgeBase.sources;
        knowledgeBase.autoCrawlingPaths =
          retellData.auto_crawling_paths || knowledgeBase.autoCrawlingPaths;
        knowledgeBase.enableAutoRefresh =
          retellData.enable_auto_refresh ?? knowledgeBase.enableAutoRefresh;
        knowledgeBase.userModifiedTimestamp =
          retellData.user_modified_timestamp ||
          knowledgeBase.userModifiedTimestamp;
        await knowledgeBase.save();
      }
    } catch (error) {
      // Log and continue with cached data
      console.warn(
        "Retell retrieve failed, serving cached KB:",
        error?.message || error
      );
    }
  }

  return successResponse(
    res,
    { knowledgeBase: knowledgeBase.toUserFormat() },
    "Knowledge base retrieved successfully"
  );
});

exports.createKnowledgeBase = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const provider = credentials.provider;

  // Generate unique knowledge base ID
  const kbId = uuidv4();

  if (provider === "retell") {
    // Retell: Create knowledge base with files, texts, and URLs

    // Get files from database if fileIds provided
    let files = [];
    if (req.body.fileIds && req.body.fileIds.length > 0) {
      files = await File.find({
        _id: { $in: req.body.fileIds },
        uploadedBy: req.user.id,
        provider: "retell",
        isActive: true,
      });

      if (files.length !== req.body.fileIds.length) {
        return next(new AppError("Some files not found or access denied", 404));
      }
    }

    // Prepare payload for Retell API
    const retellPayload = {
      name: req.body.name,
      texts: req.body.texts || [],
      urls: req.body.urls || [],
      files: files.map((file) => file.path), // File paths for Retell
    };

    const adapter = new RetellKnowledgeBaseAdapter(credentials.apiKey);
    const result = await adapter.createKnowledgeBase(retellPayload);

    if (!result.success) {
      return next(
        new AppError(
          result.errors ||
          result.error ||
          "Failed to create knowledge base (Retell)",
          400
        )
      );
    }

    // Store knowledge base in database
    const knowledgeBase = await KnowledgeBase.create({
      kbId: result.data.knowledge_base_id || kbId,
      name: req.body.name,
      provider: "retell",
      texts: req.body.texts || [],
      urls: req.body.urls || [],
      fileIds: req.body.fileIds || [],
      description: req.body.description,
      createdBy: req.user.id,
    });

    // Update file associations
    if (files.length > 0) {
      await File.updateMany(
        { _id: { $in: req.body.fileIds } },
        {
          $addToSet: { usedInKnowledgeBases: knowledgeBase.kbId },
          lastUsed: new Date(),
        }
      );
    }

    return successResponse(
      res,
      { knowledgeBase: knowledgeBase.toUserFormat() },
      "Knowledge base created successfully (Retell)"
    );
  } else if (provider === "vapi") {
    // Vapi: Create knowledge base as query tool

    // Handle files for multiple knowledge bases or single KB
    let allFileIds = [];
    let files = [];

    if (req.body.knowledgeBases && Array.isArray(req.body.knowledgeBases)) {
      // Collect all file IDs from multiple knowledge bases
      req.body.knowledgeBases.forEach((kb) => {
        if (kb.fileIds && Array.isArray(kb.fileIds)) {
          allFileIds = allFileIds.concat(kb.fileIds);
        }
      });
    } else if (req.body.fileIds && req.body.fileIds.length > 0) {
      // Single knowledge base file IDs
      allFileIds = req.body.fileIds;
    }

    // Remove duplicate file IDs for validation
    const uniqueFileIds = [...new Set(allFileIds.map((id) => id.toString()))];

    // Get files from database if fileIds provided
    if (uniqueFileIds.length > 0) {
      files = await File.find({
        _id: { $in: uniqueFileIds },
        uploadedBy: req.user.id,
        provider: "vapi",
        isActive: true,
      });
      console.log(files, allFileIds, uniqueFileIds);
      if (files.length !== uniqueFileIds.length) {
        const foundFileIds = files.map((f) => f._id.toString());
        const missingFileIds = uniqueFileIds.filter(
          (id) => !foundFileIds.includes(id.toString())
        );
        console.error("File validation failed:", {
          requested: allFileIds,
          unique: uniqueFileIds,
          found: foundFileIds,
          missing: missingFileIds,
          userId: req.user.id,
          provider: "vapi",
        });
        return next(
          new AppError(
            `Some files not found or access denied. Missing files: ${missingFileIds.join(
              ", "
            )}`,
            404
          )
        );
      }

      // Convert file _id to externalFileId for Vapi
      const vapiFileIds = files
        .map((file) => file.externalFileId)
        .filter((id) => id);
      if (vapiFileIds.length !== files.length) {
        return next(new AppError("Some files do not have Vapi file IDs", 400));
      }
    }

    // Generate function name and description
    const functionName =
      req.body.functionName ||
      `search_${req.body.name.toLowerCase().replace(/\s+/g, "_")}`;
    const functionDescription =
      req.body.functionDescription ||
      `Search through ${req.body.name} knowledge base`;



    // Prepare payload for Vapi (query tool with knowledge base)
    // Support multiple knowledge bases if provided, otherwise create single KB
    let knowledgeBasesForAPI = [];
    let knowledgeBasesForDB = [];

    if (req.body.knowledgeBases && Array.isArray(req.body.knowledgeBases)) {
      // Multiple knowledge bases provided - create separate versions for API and DB
      knowledgeBasesForAPI = req.body.knowledgeBases.map((kb) => {
        // Get external file IDs for VAPI API call
        const kbExternalFileIds = [];
        if (kb.fileIds && Array.isArray(kb.fileIds)) {
          kb.fileIds.forEach((fileId) => {
            const file = files.find(
              (f) => f._id.toString() === fileId.toString()
            );
            if (file && file.externalFileId) {
              kbExternalFileIds.push(file.externalFileId);
            }
          });
        }

        return {
          name: kb.name,
          provider: kb.provider || "google",
          description: kb.description || "",
          fileIds: kbExternalFileIds,
        };
      });

      // Keep internal IDs for database storage
      knowledgeBasesForDB = req.body.knowledgeBases.map((kb) => ({
        name: kb.name,
        provider: kb.provider || "google",
        description: kb.description || "",
        fileIds: kb.fileIds || [], // Keep internal IDs for database storage
      }));
    } else {
      // Single knowledge base (backward compatibility)
      knowledgeBasesForAPI = [
        {
          name: req.body.name,
          provider: "google", // Hardcoded as per Vapi docs
          description: req.body.description || "",
          fileIds: files.map((file) => file.externalFileId).filter((id) => id),
        },
      ];

      knowledgeBasesForDB = [
        {
          name: req.body.name,
          provider: "google",
          description: req.body.description || "",
          fileIds: allFileIds, // Store internal IDs for database
        },
      ];
    }

    // Define the regex pattern for function names
    const functionNamePattern = /^[a-zA-Z0-9_-]{1,64}$/;

    // Validate the function name before making the API call
    if (!functionNamePattern.test(functionName)) {
      return next(
        new AppError(
          "Function name must contain only letters, numbers, underscores, or hyphens (max 64 characters)",
          400
        )
      );
    }

    const vapiPayload = {
      type: "query",
      function: {
        name: functionName,
        description: functionDescription,
      },
      knowledgeBases: knowledgeBasesForAPI,
    };
    console.log(vapiPayload);


    const adapter = new VapiToolsAdapter(credentials.apiKey);
    const result = await adapter.createTool(vapiPayload);

    if (!result.success) {
      return next(
        new AppError(
          result.errors ||
          result.error ||
          "Failed to create knowledge base (Vapi)",
          400
        )
      );
    }

    // Store knowledge base in database
    const knowledgeBase = await KnowledgeBase.create({
      kbId: result.data.id,
      name: functionName, // Use function name as the KB name
      provider: "vapi",
      type: "query",
      knowledgeBases: knowledgeBasesForDB, // Store internal IDs in database
      fileIds: allFileIds, // Store all file IDs from all knowledge bases
      description: functionDescription, // Use function description as the KB description
      createdBy: req.user.id,
    });

    // Update file associations
    if (files.length > 0) {
      await File.updateMany(
        { _id: { $in: allFileIds } },
        {
          $addToSet: { usedInKnowledgeBases: knowledgeBase.kbId },
          lastUsed: new Date(),
        }
      );
    }

    return successResponse(
      res,
      { knowledgeBase: knowledgeBase.toUserFormat() },
      "Knowledge base created successfully (Vapi)"
    );
  } else {
    return next(new AppError(`Unsupported provider: ${provider}`, 400));
  }
});

exports.updateKnowledgeBase = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find knowledge base in database and ensure it belongs to the user
  const knowledgeBase = await KnowledgeBase.findOne({
    kbId: req.params.id,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  });

  if (!knowledgeBase) {
    return next(new AppError("Knowledge base not found or access denied", 404));
  }

  if (selectedProvider === "retell") {
    // Retell: Update knowledge base via API and in database

    // Get files from database if fileIds provided
    let files = [];
    if (req.body.fileIds && req.body.fileIds.length > 0) {
      files = await File.find({
        _id: { $in: req.body.fileIds },
        uploadedBy: req.user.id,
        provider: "retell",
        isActive: true,
      });

      if (files.length !== req.body.fileIds.length) {
        return next(new AppError("Some files not found or access denied", 404));
      }
    }

    // Prepare update payload for Retell
    const updatePayload = {};
    if (req.body.name) updatePayload.name = req.body.name;
    if (req.body.texts) updatePayload.texts = req.body.texts;
    if (req.body.urls) updatePayload.urls = req.body.urls;
    if (files.length > 0) updatePayload.files = files.map((file) => file.path);

    const adapter = new RetellKnowledgeBaseAdapter(credentials.apiKey);
    const result = await adapter.updateKnowledgeBase(
      knowledgeBase.kbId,
      updatePayload
    );

    if (!result.success) {
      return next(
        new AppError(
          result.errors ||
          result.error ||
          "Failed to update knowledge base (Retell)",
          400
        )
      );
    }

    // Update file associations if changed
    if (req.body.fileIds !== undefined) {
      // Remove old associations
      await File.updateMany(
        { usedInKnowledgeBases: knowledgeBase.kbId },
        { $pull: { usedInKnowledgeBases: knowledgeBase.kbId } }
      );

      // Add new associations
      if (req.body.fileIds.length > 0) {
        await File.updateMany(
          { _id: { $in: req.body.fileIds } },
          {
            $addToSet: { usedInKnowledgeBases: knowledgeBase.kbId },
            lastUsed: new Date(),
          }
        );
      }
    }

    // Update knowledge base in database
    knowledgeBase.updateFromPayload(req.body);
    await knowledgeBase.save();

    return successResponse(
      res,
      { knowledgeBase: knowledgeBase.toUserFormat() },
      "Knowledge base updated successfully (Retell)"
    );
  } else if (selectedProvider === "vapi") {
    // Vapi: Update knowledge base (query tool) via API and in database

    // Handle files for multiple knowledge bases or single KB
    let allFileIds = [];
    let files = [];

    if (req.body.knowledgeBases && Array.isArray(req.body.knowledgeBases)) {
      // Collect all file IDs from multiple knowledge bases
      req.body.knowledgeBases.forEach((kb) => {
        if (kb.fileIds && Array.isArray(kb.fileIds)) {
          allFileIds = allFileIds.concat(kb.fileIds);
        }
      });
    } else if (req.body.fileIds !== undefined) {
      // Single knowledge base file IDs
      allFileIds = req.body.fileIds || [];
    }

    // Remove duplicate file IDs for validation
    const uniqueFileIds = [...new Set(allFileIds.map((id) => id.toString()))];

    // Get files from database if fileIds provided
    if (uniqueFileIds.length > 0) {
      files = await File.find({
        _id: { $in: uniqueFileIds },
        uploadedBy: req.user.id,
        provider: "vapi",
        isActive: true,
      });

      if (files.length !== uniqueFileIds.length) {
        const foundFileIds = files.map((f) => f._id.toString());
        const missingFileIds = uniqueFileIds.filter(
          (id) => !foundFileIds.includes(id.toString())
        );
        console.error("File validation failed in update:", {
          requested: allFileIds,
          unique: uniqueFileIds,
          found: foundFileIds,
          missing: missingFileIds,
          userId: req.user.id,
          provider: "vapi",
        });
        return next(
          new AppError(
            `Some files not found or access denied. Missing files: ${missingFileIds.join(
              ", "
            )}`,
            404
          )
        );
      }

      // Convert file _id to externalFileId for Vapi
      const vapiFileIds = files
        .map((file) => file.externalFileId)
        .filter((id) => id);
      if (vapiFileIds.length !== files.length) {
        return next(new AppError("Some files do not have Vapi file IDs", 400));
      }
    }

    if (allFileIds.length > 0 || req.body.knowledgeBases) {
      // Generate function name and description for update
      const currentKBName =
        knowledgeBase.knowledgeBases[0]?.name || knowledgeBase.name;
      const functionName =
        req.body.functionName ||
        knowledgeBase.name ||
        `search_${(req.body.name || currentKBName)
          .toLowerCase()
          .replace(/\s+/g, "_")}`;
      const functionDescription =
        req.body.functionDescription ||
        knowledgeBase.description ||
        `Search through ${req.body.name || currentKBName} knowledge base`;

      // Prepare update payload for Vapi
      // Support multiple knowledge bases if provided, otherwise update existing structure
      let knowledgeBasesForAPI = [];
      let knowledgeBasesForDB = [];

      if (req.body.knowledgeBases && Array.isArray(req.body.knowledgeBases)) {
        // Multiple knowledge bases provided - create separate versions for API and DB
        knowledgeBasesForAPI = req.body.knowledgeBases.map((kb) => {
          // Get external file IDs for VAPI API call
          const kbExternalFileIds = [];
          if (kb.fileIds && Array.isArray(kb.fileIds)) {
            kb.fileIds.forEach((fileId) => {
              const file = files.find(
                (f) => f._id.toString() === fileId.toString()
              );
              if (file && file.externalFileId) {
                kbExternalFileIds.push(file.externalFileId);
              }
            });
          }

          return {
            name: kb.name,
            provider: kb.provider || "google",
            description: kb.description || "",
            fileIds: kbExternalFileIds,
          };
        });

        // Keep internal IDs for database storage
        knowledgeBasesForDB = req.body.knowledgeBases.map((kb) => ({
          name: kb.name,
          provider: kb.provider || "google",
          description: kb.description || "",
          fileIds: kb.fileIds || [], // Keep internal IDs for database storage
        }));
      } else {
        // Single knowledge base update (backward compatibility)
        knowledgeBasesForAPI = [
          {
            name: req.body.name || currentKBName,
            provider: "google", // Hardcoded as per Vapi docs
            description:
              req.body.description !== undefined
                ? req.body.description
                : knowledgeBase.knowledgeBases[0]?.description || "",
            fileIds: files
              .map((file) => file.externalFileId)
              .filter((id) => id),
          },
        ];

        knowledgeBasesForDB = [
          {
            name: req.body.name || currentKBName,
            provider: "google",
            description:
              req.body.description !== undefined
                ? req.body.description
                : knowledgeBase.knowledgeBases[0]?.description || "",
            fileIds: allFileIds, // Store internal IDs for database
          },
        ];
      }
      // Define the regex pattern for function names
      const functionNamePattern = /^[a-zA-Z0-9_-]{1,64}$/;

      // Validate the function name before making the API call
      if (!functionNamePattern.test(functionName)) {
        return next(
          new AppError(
            "Function name must contain only letters, numbers, underscores, or hyphens (max 64 characters)",
            400
          )
        );
      }
      const vapiPayload = {
        type: "query",
        function: {
          name: functionName,
          description: functionDescription,
        },
        knowledgeBases: knowledgeBasesForAPI,
      };
      console.log(vapiPayload);

      const adapter = new VapiToolsAdapter(credentials.apiKey);
      const result = await adapter.updateTool(knowledgeBase.kbId, vapiPayload);
      console.log(result)
      if (!result.success) {
        return next(
          new AppError(
            result.errors ||
            result.error ||
            "Failed to update knowledge base (Vapi)",
            400
          )
        );
      }

      // Update file associations
      // Remove old associations
      await File.updateMany(
        { usedInKnowledgeBases: knowledgeBase.kbId },
        { $pull: { usedInKnowledgeBases: knowledgeBase.kbId } }
      );

      // Add new associations
      if (allFileIds.length > 0) {
        await File.updateMany(
          { _id: { $in: allFileIds } },
          {
            $addToSet: { usedInKnowledgeBases: knowledgeBase.kbId },
            lastUsed: new Date(),
          }
        );
      }

      // Update knowledge base in database
      const updatePayload = {
        name: functionName, // Store function name as KB name
        description: functionDescription, // Store function description as KB description
        knowledgeBases: knowledgeBasesForDB, // Store internal IDs in database
        fileIds: allFileIds, // Store all file IDs from all knowledge bases
      };
      knowledgeBase.updateFromPayload(updatePayload);
    } else {
      // Only update name/description without changing files
      const currentKB = knowledgeBase.knowledgeBases[0] || {};
      const functionName =
        req.body.functionName ||
        knowledgeBase.name ||
        `search_${(req.body.name || currentKB.name)
          .toLowerCase()
          .replace(/\s+/g, "_")}`;
      const functionDescription =
        req.body.functionDescription ||
        knowledgeBase.description ||
        `Search through ${req.body.name || currentKB.name} knowledge base`;

      // For VAPI API, we need to convert internal IDs to external IDs
      let knowledgeBasesForAPI = [];
      let knowledgeBasesForDB = [];

      if (req.body.knowledgeBases && Array.isArray(req.body.knowledgeBases)) {
        // Multiple knowledge bases provided - keep internal for DB, convert to external for API
        knowledgeBasesForDB = req.body.knowledgeBases.map((kb) => ({
          name: kb.name,
          provider: kb.provider || "google",
          description: kb.description || "",
          fileIds: kb.fileIds || [], // Keep internal IDs for database
        }));

        // Convert internal IDs to external for API (need to fetch files to get external IDs)
        knowledgeBasesForAPI = await Promise.all(
          req.body.knowledgeBases.map(async (kb) => {
            const externalFileIds = [];
            if (kb.fileIds && Array.isArray(kb.fileIds)) {
              const kbFiles = await File.find({
                _id: { $in: kb.fileIds },
                uploadedBy: req.user.id,
                provider: "vapi",
                isActive: true,
              });
              externalFileIds.push(
                ...kbFiles.map((f) => f.externalFileId).filter(Boolean)
              );
            }
            return {
              name: kb.name,
              provider: kb.provider || "google",
              description: kb.description || "",
              fileIds: externalFileIds,
            };
          })
        );
      } else {
        // Single knowledge base update - preserve existing files
        knowledgeBasesForDB = [
          {
            name: req.body.name || currentKB.name,
            provider: "google",
            description:
              req.body.description !== undefined
                ? req.body.description
                : currentKB.description,
            fileIds: currentKB.fileIds || [], // Keep existing internal IDs
          },
        ];

        // Convert existing internal IDs to external for API
        const externalFileIds = [];
        if (currentKB.fileIds && Array.isArray(currentKB.fileIds)) {
          const kbFiles = await File.find({
            _id: { $in: currentKB.fileIds },
            uploadedBy: req.user.id,
            provider: "vapi",
            isActive: true,
          });
          externalFileIds.push(
            ...kbFiles.map((f) => f.externalFileId).filter(Boolean)
          );
        }

        knowledgeBasesForAPI = [
          {
            name: req.body.name || currentKB.name,
            provider: "google",
            description:
              req.body.description !== undefined
                ? req.body.description
                : currentKB.description,
            fileIds: externalFileIds,
          },
        ];
      }

      const vapiPayload = {
        type: "query",
        function: {
          name: functionName,
          description: functionDescription,
        },
        knowledgeBases: knowledgeBasesForAPI,
      };

      const adapter = new VapiToolsAdapter(credentials.apiKey);
      const result = await adapter.updateTool(knowledgeBase.kbId, vapiPayload);

      if (!result.success) {
        return next(
          new AppError(
            result.errors ||
            result.error ||
            "Failed to update knowledge base (Vapi)",
            400
          )
        );
      }

      // Update knowledge base in database
      const updatePayload = {
        name: functionName, // Store function name as KB name
        description: functionDescription, // Store function description as KB description
        knowledgeBases: knowledgeBasesForDB, // Store internal IDs in database
      };
      knowledgeBase.updateFromPayload(updatePayload);
    }

    await knowledgeBase.save();

    return successResponse(
      res,
      { knowledgeBase: knowledgeBase.toUserFormat() },
      "Knowledge base updated successfully (Vapi)"
    );
  } else {
    return next(new AppError(`Unsupported provider: ${selectedProvider}`, 400));
  }
});

exports.deleteKnowledgeBase = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get AI provider credentials from user/agency settings
  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  // Find knowledge base in database and ensure it belongs to the user
  const knowledgeBase = await KnowledgeBase.findOne({
    kbId: req.params.id,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  });

  if (!knowledgeBase) {
    return next(new AppError("Knowledge base not found or access denied", 404));
  }

  // Get all agents that have this knowledge base linked
  const Agent = require("../models/agent");
  const linkedAgents = await Agent.find({
    knowledgeBaseIds: knowledgeBase.kbId,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  });

  // TODO: Remove knowledge base from connected agents
  // This will be implemented when we add KB support to agents

  try {
    if (selectedProvider === "retell") {
      // Retell: Delete knowledge base via API
      const adapter = new RetellKnowledgeBaseAdapter(credentials.apiKey);
      const result = await adapter.deleteKnowledgeBase(knowledgeBase.kbId);

      if (!result.success) {
        console.warn(
          `Failed to delete knowledge base from Retell: ${result.error}`
        );
        // Continue with local deletion even if API deletion fails
      }
    } else if (selectedProvider === "vapi") {
      // Vapi: Delete knowledge base (query tool) via API
      const adapter = new VapiToolsAdapter(credentials.apiKey);
      const result = await adapter.deleteTool(knowledgeBase.kbId);

      if (!result.success) {
        console.warn(
          `Failed to delete knowledge base from Vapi: ${result.error}`
        );
        // Continue with local deletion even if API deletion fails
      }
    }

    await Agent.updateMany(
      {
        createdBy: req.user.id,
        provider: selectedProvider,
        isActive: true,
        knowledgeBaseIds: knowledgeBase.kbId
      },
      {
        $pull: { knowledgeBaseIds: knowledgeBase.kbId },
        $set: { lastUpdated: new Date() }
      }
    );


    // Remove file associations
    await File.updateMany(
      { usedInKnowledgeBases: knowledgeBase.kbId },
      {
        $pull: { usedInKnowledgeBases: knowledgeBase.kbId },
        lastUsed: new Date(),
      }
    );

    // Soft delete knowledge base in database
    knowledgeBase.isActive = false;
    knowledgeBase.lastUpdated = new Date();
    // Clear associations
    knowledgeBase.linkedToAgents = [];
    knowledgeBase.linkedToLLMs = [];
    await knowledgeBase.save();

    return successResponse(
      res,
      {
        removedFromAgents: linkedAgents.length,
        affectedAgents: linkedAgents.map((a) => a.agentId),
      },
      `Knowledge base deleted successfully (${selectedProvider})`
    );
  } catch (error) {
    console.error(
      `Error deleting knowledge base ${knowledgeBase.kbId}:`,
      error
    );
    return next(
      new AppError(`Failed to delete knowledge base: ${error.message}`, 500)
    );
  }
});

// Retell: Add sources to a knowledge base
exports.addKnowledgeBaseSources = catchAsync(async (req, res, next) => {
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  const knowledgeBase = await KnowledgeBase.findOne({
    kbId: req.params.id,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  });

  if (!knowledgeBase) {
    return next(new AppError("Knowledge base not found or access denied", 404));
  }

  if (selectedProvider !== "retell") {
    return next(new AppError("Add sources is only supported for Retell", 400));
  }

  // Get files from DB for provided fileIds to obtain file paths
  let files = [];
  if (req.body.fileIds && req.body.fileIds.length > 0) {
    files = await File.find({
      _id: { $in: req.body.fileIds },
      uploadedBy: req.user.id,
      provider: "retell",
      isActive: true,
    });

    if (files.length !== req.body.fileIds.length) {
      return next(new AppError("Some files not found or access denied", 404));
    }
  }

  const adapter = new RetellKnowledgeBaseAdapter(credentials.apiKey);
  const result = await adapter.addSources(knowledgeBase.kbId, {
    texts: req.body.texts || [],
    urls: req.body.urls || [],
    files: files.map((f) => f.path),
  });

  if (!result.success) {
    return next(
      new AppError(
        result.errors || result.error || "Failed to add sources (Retell)",
        400
      )
    );
  }

  // Refresh from Retell and update cache
  try {
    const retrieve = await adapter.retrieveKnowledgeBase(knowledgeBase.kbId);
    if (retrieve.success && retrieve.data) {
      const retellData = retrieve.data;
      knowledgeBase.status = retellData.status || knowledgeBase.status;
      knowledgeBase.sources =
        retellData.knowledge_base_sources || knowledgeBase.sources;
      knowledgeBase.autoCrawlingPaths =
        retellData.auto_crawling_paths || knowledgeBase.autoCrawlingPaths;
      knowledgeBase.enableAutoRefresh =
        retellData.enable_auto_refresh ?? knowledgeBase.enableAutoRefresh;
      knowledgeBase.userModifiedTimestamp =
        retellData.user_modified_timestamp ||
        knowledgeBase.userModifiedTimestamp;
      await knowledgeBase.save();
    }
  } catch (e) {
    console.warn("Failed to refresh after addSources:", e?.message || e);
  }

  return successResponse(
    res,
    { knowledgeBase: knowledgeBase.toUserFormat() },
    "Sources added successfully"
  );
});

// Retell: Delete a source from a knowledge base
exports.deleteKnowledgeBaseSource = catchAsync(async (req, res, next) => {
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  const credentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const selectedProvider = credentials.provider;

  const knowledgeBase = await KnowledgeBase.findOne({
    kbId: req.params.id,
    createdBy: req.user.id,
    provider: selectedProvider,
    isActive: true,
  });

  if (!knowledgeBase) {
    return next(new AppError("Knowledge base not found or access denied", 404));
  }

  if (selectedProvider !== "retell") {
    return next(
      new AppError("Delete source is only supported for Retell", 400)
    );
  }

  const sourceId = req.params.sourceId;
  if (!sourceId) {
    return next(new AppError("sourceId is required", 400));
  }

  const adapter = new RetellKnowledgeBaseAdapter(credentials.apiKey);
  const result = await adapter.deleteSource(knowledgeBase.kbId, sourceId);

  if (!result.success) {
    return next(
      new AppError(
        result.errors || result.error || "Failed to delete source (Retell)",
        400
      )
    );
  }

  // Refresh from Retell and update cache
  try {
    const retrieve = await adapter.retrieveKnowledgeBase(knowledgeBase.kbId);
    if (retrieve.success && retrieve.data) {
      const retellData = retrieve.data;
      knowledgeBase.status = retellData.status || knowledgeBase.status;
      knowledgeBase.sources =
        retellData.knowledge_base_sources || knowledgeBase.sources;
      knowledgeBase.autoCrawlingPaths =
        retellData.auto_crawling_paths || knowledgeBase.autoCrawlingPaths;
      knowledgeBase.enableAutoRefresh =
        retellData.enable_auto_refresh ?? knowledgeBase.enableAutoRefresh;
      knowledgeBase.userModifiedTimestamp =
        retellData.user_modified_timestamp ||
        knowledgeBase.userModifiedTimestamp;
      await knowledgeBase.save();
    }
  } catch (e) {
    console.warn("Failed to refresh after deleteSource:", e?.message || e);
  }

  return successResponse(
    res,
    { knowledgeBase: knowledgeBase.toUserFormat() },
    "Source deleted successfully"
  );
});
