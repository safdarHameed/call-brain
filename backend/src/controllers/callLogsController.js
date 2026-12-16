/**
 * Controller for Call Logs resource.
 */

const CallLog = require("../models/callLog");
const Agent = require("../models/agent");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");

/**
 * List all call logs for the authenticated user
 * GET /api/v1/call-logs
 * Query params: assistantId, provider, limit, offset, startDate, endDate
 */
exports.listCallLogs = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const {
    assistantId,
    provider,
    limit = 50,
    offset = 0,
    startDate,
    endDate,
  } = req.query;

  // Build query
  const query = { createdBy: userId };

  if (assistantId) {
    query.assistantId = assistantId;
  }

  if (provider) {
    query.provider = provider;
  }

  if (startDate || endDate) {
    query.startTime = {};
    if (startDate) {
      query.startTime.$gte = new Date(startDate);
    }
    if (endDate) {
      query.startTime.$lte = new Date(endDate);
    }
  }

  // Execute query with pagination
  const callLogs = await CallLog.find(query)
    .sort({ startTime: -1 }) // Most recent first
    .limit(parseInt(limit))
    .skip(parseInt(offset))
    .populate("agent", "name agentId provider")
    .lean();

  // Get total count for pagination
  const total = await CallLog.countDocuments(query);

  // Transform to user-friendly format
  const formattedCallLogs = callLogs.map((log) => {
    const callLog = new CallLog(log);
    return callLog.toUserFormat();
  });

  return successResponse(
    res,
    {
      callLogs: formattedCallLogs,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: parseInt(offset) + formattedCallLogs.length < total,
      },
    },
    "Call logs retrieved successfully"
  );
});

/**
 * Get a single call log by ID
 * GET /api/v1/call-logs/:id
 */
exports.getCallLog = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { id } = req.params;

  const callLog = await CallLog.findOne({
    _id: id,
    createdBy: userId,
  }).populate("agent", "name agentId provider");

  if (!callLog) {
    return next(new AppError("Call log not found", 404));
  }

  return successResponse(
    res,
    { callLog: callLog.toUserFormat() },
    "Call log retrieved successfully"
  );
});

/**
 * Create a new call log (primarily used internally by webhook handlers)
 * POST /api/v1/call-logs
 */
exports.createCallLog = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const callLogData = req.body;

  // Ensure createdBy is set to the authenticated user
  callLogData.createdBy = userId;

  // Try to find and link the agent if assistantId is provided
  if (callLogData.assistantId && !callLogData.agent) {
    const agent = await Agent.findOne({
      agentId: callLogData.assistantId,
      createdBy: userId,
    });
    if (agent) {
      callLogData.agent = agent._id;
    }
  }

  // Check if call log already exists (prevent duplicates)
  const existingCallLog = await CallLog.findOne({
    provider: callLogData.provider,
    callId: callLogData.callId,
  });

  if (existingCallLog) {
    // Update existing call log instead of creating duplicate
    Object.assign(existingCallLog, callLogData);
    await existingCallLog.save();

    return successResponse(
      res,
      { callLog: existingCallLog.toUserFormat() },
      "Call log updated successfully"
    );
  }

  const callLog = await CallLog.create(callLogData);

  return res.status(201).json({
    success: true,
    data: { callLog: callLog.toUserFormat() },
    message: "Call log created successfully",
  });
});

/**
 * Update a call log by ID
 * PATCH /api/v1/call-logs/:id
 */
exports.updateCallLog = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { id } = req.params;
  const updateData = req.body;

  const callLog = await CallLog.findOne({
    _id: id,
    createdBy: userId,
  });

  if (!callLog) {
    return next(new AppError("Call log not found", 404));
  }

  // Update fields
  Object.assign(callLog, updateData);
  await callLog.save();

  return successResponse(
    res,
    { callLog: callLog.toUserFormat() },
    "Call log updated successfully"
  );
});

/**
 * Delete a call log by ID
 * DELETE /api/v1/call-logs/:id
 */
exports.deleteCallLog = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { id } = req.params;

  const callLog = await CallLog.findOneAndDelete({
    _id: id,
    createdBy: userId,
  });

  if (!callLog) {
    return next(new AppError("Call log not found", 404));
  }

  return successResponse(res, {}, "Call log deleted successfully");
});
