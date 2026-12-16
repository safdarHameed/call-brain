const VapiAnalyticsAdapter = require("../services/vapi/vapiAnalyticsAdapter");
const RetellAnalyticsAdapter = require("../services/retell/retellAnalyticsAdapter");
const DatabaseAnalyticsAdapter = require("../services/database/databaseAnalyticsAdapter");
const CredentialService = require("../services/credentialService");
const Agent = require("../models/agent");
const { successResponse } = require("../utils/response");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");

// Use database analytics by default (much faster than API calls)
// Set USE_API_ANALYTICS=true to use external APIs instead
const USE_DATABASE_ANALYTICS = process.env.USE_API_ANALYTICS !== "true";

/**
 * Get analytics for client
 * Requires timeRange and optional timezone parameters
 */
exports.getClientAnalytics = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Validate required parameters
  const { start, end, step = "day" } = req.query;
  const timezone = req.query.timezone || "UTC";

  if (!start || !end) {
    return next(
      new AppError("start and end date parameters are required", 400)
    );
  }

  try {
    // Get AI provider credentials from user's agency settings
    const credentials = await CredentialService.getAIProviderCredentials(
      req.user.id
    );

    const selectedProvider = credentials.provider;

    // Validate provider supports analytics
    if (selectedProvider !== "vapi" && selectedProvider !== "retell") {
      return next(
        new AppError(
          "Analytics is only available for VAPI and Retell providers",
          400
        )
      );
    }

    // Prepare time range
    const timeRange = {
      start: start,
      end: end,
      step: step,
    };

    // Get client's agents from database (filtered by provider)
    const clientAgents = await Agent.find({
      createdBy: req.user.id,
      provider: selectedProvider,
      isActive: true,
    });

    // Extract assistantIds from client's agents
    const clientAssistantIds = clientAgents.map((agent) => agent.agentId);

    if (clientAssistantIds.length === 0) {
      return successResponse(
        res,
        {
          analytics: [],
          timeRange: timeRange,
          timezone: timezone,
          provider: selectedProvider,
          message: `No ${selectedProvider.toUpperCase()} agents found for this client`,
        },
        `No ${selectedProvider.toUpperCase()} agents found for analytics`
      );
    }

    let result;

    // Use database analytics by default (much faster)
    if (USE_DATABASE_ANALYTICS) {
      const adapter = new DatabaseAnalyticsAdapter();
      result = await adapter.getAnalytics({
        assistantIds: clientAssistantIds,
        timeRange,
        timezone,
        provider: selectedProvider,
      });

      if (!result.success) {
        return next(
          new AppError(result.error || "Failed to fetch analytics data", 400)
        );
      }

      return successResponse(
        res,
        {
          analytics: result.data,
          timeRange: timeRange,
          timezone: timezone,
          provider: selectedProvider,
          clientAssistantIds: clientAssistantIds,
          totalAgents: clientAgents.length,
          source: "database", // Indicate data source
        },
        "Client analytics retrieved successfully (from database)"
      );
    }

    // Fallback to API-based analytics if USE_API_ANALYTICS=true
    if (selectedProvider === "vapi") {
      const adapter = new VapiAnalyticsAdapter(credentials.apiKey);
      result = await adapter.getAnalytics({ timeRange, timezone });

      if (!result.success) {
        return next(
          new AppError(result.error || "Failed to fetch analytics data", 400)
        );
      }

      // Filter analytics results to only include client's assistants
      const filteredAnalytics = result.data.map((queryResult) => ({
        ...queryResult,
        result: queryResult.result.filter((item) =>
          clientAssistantIds.includes(item.assistantId)
        ),
      }));

      return successResponse(
        res,
        {
          analytics: filteredAnalytics,
          timeRange: timeRange,
          timezone: timezone,
          provider: selectedProvider,
          clientAssistantIds: clientAssistantIds,
          totalAgents: clientAgents.length,
          source: "api",
        },
        "Client analytics retrieved successfully"
      );
    } else if (selectedProvider === "retell") {
      const adapter = new RetellAnalyticsAdapter(credentials.apiKey);

      // Retell adapter needs the agent IDs upfront for filtering
      result = await adapter.getAnalytics({
        agentIds: clientAssistantIds,
        timeRange,
        timezone,
      });

      if (!result.success) {
        return next(
          new AppError(result.error || "Failed to fetch analytics data", 400)
        );
      }

      // Data is already filtered by user's agents in the adapter
      return successResponse(
        res,
        {
          analytics: result.data,
          timeRange: timeRange,
          timezone: timezone,
          provider: selectedProvider,
          clientAssistantIds: clientAssistantIds,
          totalAgents: clientAgents.length,
          source: "api",
        },
        "Client analytics retrieved successfully"
      );
    }
  } catch (error) {
    return next(
      new AppError(`Failed to fetch client analytics: ${error.message}`, 500)
    );
  }
});

/**
 * Get analytics for a specific assistant (for clients)
 * Requires assistantId, timeRange and optional timezone parameters
 */
exports.getClientAssistantAnalytics = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Validate required parameters
  const { assistantId } = req.params;
  const { start, end, step = "day" } = req.query;
  const timezone = req.query.timezone || "UTC";

  if (!assistantId) {
    return next(new AppError("assistantId parameter is required", 400));
  }

  if (!start || !end) {
    return next(
      new AppError("start and end date parameters are required", 400)
    );
  }

  try {
    // Get AI provider credentials from user's agency settings
    const credentials = await CredentialService.getAIProviderCredentials(
      req.user.id
    );

    const selectedProvider = credentials.provider;

    // Validate provider supports analytics
    if (selectedProvider !== "vapi" && selectedProvider !== "retell") {
      return next(
        new AppError(
          "Analytics is only available for VAPI and Retell providers",
          400
        )
      );
    }

    // Prepare time range
    const timeRange = {
      start: start,
      end: end,
      step: step,
    };

    // Verify that the assistantId belongs to this client
    const clientAgent = await Agent.findOne({
      createdBy: req.user.id,
      provider: selectedProvider,
      agentId: assistantId,
      isActive: true,
    });

    if (!clientAgent) {
      return next(
        new AppError(
          "Assistant not found or does not belong to this client",
          404
        )
      );
    }

    let result;

    // Use database analytics by default (much faster)
    if (USE_DATABASE_ANALYTICS) {
      const adapter = new DatabaseAnalyticsAdapter();
      result = await adapter.getAssistantAnalytics({
        assistantId,
        timeRange,
        timezone,
        provider: selectedProvider,
      });

      if (!result.success) {
        return next(
          new AppError(
            result.error || "Failed to fetch assistant analytics data",
            400
          )
        );
      }
    } else {
      // Fallback to API-based analytics if USE_API_ANALYTICS=true
      if (selectedProvider === "vapi") {
        const adapter = new VapiAnalyticsAdapter(credentials.apiKey);

        // Get analytics data for specific assistant
        result = await adapter.getAssistantAnalytics({
          assistantId,
          timeRange,
          timezone,
        });

        if (!result.success) {
          return next(
            new AppError(
              result.error || "Failed to fetch assistant analytics data",
              400
            )
          );
        }
      } else if (selectedProvider === "retell") {
        const adapter = new RetellAnalyticsAdapter(credentials.apiKey);

        // Get analytics data for specific assistant
        result = await adapter.getAssistantAnalytics({
          agentId: assistantId,
          timeRange,
          timezone,
        });

        if (!result.success) {
          return next(
            new AppError(
              result.error || "Failed to fetch assistant analytics data",
              400
            )
          );
        }
      }
    }

    return successResponse(
      res,
      {
        analytics: result.data,
        assistantId: assistantId,
        assistantName: clientAgent.name,
        timeRange: timeRange,
        timezone: timezone,
        provider: selectedProvider,
      },
      "Assistant analytics retrieved successfully"
    );
  } catch (error) {
    return next(
      new AppError(`Failed to fetch assistant analytics: ${error.message}`, 500)
    );
  }
});
