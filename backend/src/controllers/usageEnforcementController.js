const UsageEnforcementService = require("../services/usageEnforcementService");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");

/**
 * Usage Enforcement Controller
 * Provides API endpoints for usage enforcement operations
 */
class UsageEnforcementController {
  /**
   * Get enforcement status for current client
   * GET /api/usage-enforcement/status
   */
  static getEnforcementStatus = catchAsync(async (req, res) => {
    const clientId = req.user.id;

    const status = await UsageEnforcementService.getEnforcementStatus(clientId);

    return successResponse(res, {
      message: "Enforcement status retrieved successfully",
      data: status,
    });
  });

  /**
   * Get enforcement statistics for agency
   * GET /api/usage-enforcement/agency-statistics
   */
  static getAgencyStatistics = catchAsync(async (req, res) => {
    const agencyId = req.user.id;

    // Verify user is an agency
    if (req.user.role !== "agency") {
      throw new AppError(
        "Only agency users can access enforcement statistics",
        403
      );
    }

    const statistics = await UsageEnforcementService.getEnforcementStatistics(
      agencyId
    );

    return successResponse(res, {
      message: "Enforcement statistics retrieved successfully",
      data: statistics,
    });
  });

  /**
   * Manual enforcement trigger (for admin/agency use)
   * POST /api/usage-enforcement/manual-enforcement
   */
  static manualEnforcement = catchAsync(async (req, res) => {
    const { clientId, assistantId } = req.body;

    // Verify user is admin or agency
    if (!["admin", "agency"].includes(req.user.role)) {
      throw new AppError("Unauthorized access", 403);
    }

    if (!clientId) {
      throw new AppError("Client ID is required", 400);
    }

    const result = await UsageEnforcementService.manualEnforcement(
      clientId,
      assistantId
    );

    return successResponse(res, {
      message: "Manual enforcement completed",
      data: result,
    });
  });

  /**
   * Get enforcement status for specific client (admin/agency only)
   * GET /api/usage-enforcement/client/:clientId
   */
  static getClientEnforcementStatus = catchAsync(async (req, res) => {
    const { clientId } = req.params;

    // Verify user is admin or agency
    if (!["admin", "agency"].includes(req.user.role)) {
      throw new AppError("Unauthorized access", 403);
    }

    const status = await UsageEnforcementService.getEnforcementStatus(clientId);

    return successResponse(res, {
      message: "Client enforcement status retrieved successfully",
      data: status,
    });
  });

  /**
   * Get all clients with enforcement status (agency only)
   * GET /api/usage-enforcement/clients
   */
  static getAgencyClientsEnforcementStatus = catchAsync(async (req, res) => {
    const agencyId = req.user.id;

    // Verify user is an agency
    if (req.user.role !== "agency") {
      throw new AppError(
        "Only agency users can access client enforcement status",
        403
      );
    }

    const User = require("../models/user");
    const clients = await User.find({ agencyId, role: "client" }).select(
      "_id email"
    );

    const clientsStatus = [];
    for (const client of clients) {
      try {
        const status = await UsageEnforcementService.getEnforcementStatus(
          client._id
        );
        clientsStatus.push({
          clientId: client._id,
          clientEmail: client.email,
          ...status,
        });
      } catch (error) {
        console.error(
          `Error getting enforcement status for client ${client._id}:`,
          error
        );
        clientsStatus.push({
          clientId: client._id,
          clientEmail: client.email,
          error: "Failed to get status",
        });
      }
    }

    return successResponse(res, {
      message: "Agency clients enforcement status retrieved successfully",
      data: {
        totalClients: clients.length,
        clients: clientsStatus,
      },
    });
  });
}

module.exports = UsageEnforcementController;
