const UsageService = require("./usageService");
const CredentialService = require("./credentialService");
const VapiPhoneNumberAdapter = require("./vapi/vapiPhoneNumberAdapter");
const PhoneNumber = require("../models/phoneNumber");
const Agent = require("../models/agent");

class UsageEnforcementService {
  /**
   * Main enforcement logic - checks limits and takes action if needed
   * @param {string} clientId - Client user ID
   * @param {string} assistantId - Assistant ID
   * @returns {Promise<Object>} Enforcement result
   */
  static async enforceUsageLimits(clientId, assistantId) {
    try {
      console.log(
        `Enforcing usage limits for client ${clientId}, assistant ${assistantId}`
      );

      // Check if usage limits are exceeded
      const limitCheck = await UsageService.checkUsageLimits(
        clientId,
        assistantId
      );

      if (!limitCheck.isExceeded) {
        return {
          action: "none",
          reason: "Usage within limits",
          limitCheck,
        };
      }

      // Usage limit exceeded - handle unassignment
      const unassignmentResult = await UsageService.handleUsageLimitExceeded(
        clientId,
        assistantId
      );

      return {
        action: "unassigned_phone_numbers",
        reason: "Usage limit exceeded",
        limitCheck,
        unassignmentResult,
      };
    } catch (error) {
      console.error("Error enforcing usage limits:", error);
      throw error;
    }
  }

  /**
   * Reassign phone numbers after credit purchase
   * @param {string} clientId - Client user ID
   * @param {string} assistantId - Assistant ID (optional, if null reassigns all)
   * @returns {Promise<Object>} Reassignment result
   */
  static async reassignPhoneNumbersAfterCreditPurchase(
    clientId,
    assistantId = null
  ) {
    try {
      console.log(
        `Reassigning phone numbers after credit purchase for client ${clientId}${
          assistantId ? `, assistant ${assistantId}` : ""
        }`
      );

      // Check if client can make calls now
      const canMakeCalls = await UsageService.canClientMakeCalls(clientId);

      if (!canMakeCalls.canMakeCalls) {
        return {
          success: false,
          reason: "Client still cannot make calls - insufficient credits",
          canMakeCalls,
        };
      }

      // Get reassignment candidates
      const { candidates, totalCandidates } =
        await UsageService.getReassignmentCandidates(clientId, assistantId);

      if (totalCandidates === 0) {
        return {
          success: true,
          message: "No phone numbers to reassign",
          reassignedCount: 0,
        };
      }

      // Get AI provider credentials
      const aiCredentials = await CredentialService.getAIProviderCredentials(
        clientId
      );

      // Support both VAPI and Retell providers
      if (
        aiCredentials.provider !== "vapi" &&
        aiCredentials.provider !== "retell"
      ) {
        return {
          success: false,
          error:
            "Only VAPI and Retell providers are supported for phone number reassignment",
        };
      }
      const results = [];
      const errors = [];

      // Reassign each phone number based on provider
      for (const candidate of candidates) {
        try {
          let result;

          if (aiCredentials.provider === "vapi") {
            // VAPI reassignment
            const vapiAdapter = new VapiPhoneNumberAdapter(
              aiCredentials.apiKey
            );
            result = await vapiAdapter.assignAssistantToPhoneNumber(
              candidate.phoneNumberId,
              { assistantId: candidate.assignedTo }
            );
          } else if (aiCredentials.provider === "retell") {
            // Retell reassignment
            const RetellPhoneNumberAdapter = require("./retell/retellPhoneNumberAdapter");
            const retellAdapter = new RetellPhoneNumberAdapter(
              aiCredentials.apiKey
            );
            result = await retellAdapter.assignAgentToPhoneNumber(
              candidate.phoneNumber,
              {
                inbound_agent_id: candidate.assignedTo,
                outbound_agent_id: candidate.assignedTo,
              }
            );
          }

          if (result.success) {
            // Update database to reflect reassignment
            const query =
              aiCredentials.provider === "vapi"
                ? {
                    vapiPhoneNumberId: candidate.phoneNumberId,
                    purchasedBy: clientId,
                  }
                : {
                    retellPhoneNumberId: candidate.phoneNumberId,
                    purchasedBy: clientId,
                  };

            await PhoneNumber.findOneAndUpdate(query, {
              isAssigned: true,
              assignedTo: candidate.assignedTo,
              unassignedAt: null,
              unassignedReason: null,
              reassignedAt: new Date(),
            });

            results.push({
              phoneNumberId: candidate.phoneNumberId,
              phoneNumber: candidate.phoneNumber,
              assistantId: candidate.assignedTo,
              provider: aiCredentials.provider,
              success: true,
              message: "Phone number reassigned successfully",
            });
          } else {
            errors.push({
              phoneNumberId: candidate.phoneNumberId,
              phoneNumber: candidate.phoneNumber,
              assistantId: candidate.assignedTo,
              provider: aiCredentials.provider,
              success: false,
              error: result.error,
            });
          }
        } catch (error) {
          errors.push({
            phoneNumberId: candidate.phoneNumberId,
            phoneNumber: candidate.phoneNumber,
            assistantId: candidate.assignedTo,
            provider: aiCredentials.provider,
            success: false,
            error: error.message || "Unknown error occurred",
          });
        }
      }

      const successCount = results.length;
      const errorCount = errors.length;

      console.log(
        `Phone number reassignment completed for client ${clientId}:`,
        {
          totalCandidates,
          successfulReassignments: successCount,
          failedReassignments: errorCount,
        }
      );

      return {
        success: true,
        clientId,
        assistantId,
        totalCandidates,
        successfulReassignments: successCount,
        failedReassignments: errorCount,
        results,
        errors: errors.length > 0 ? errors : undefined,
        message: `Reassigned ${successCount} out of ${totalCandidates} phone numbers after credit purchase`,
      };
    } catch (error) {
      console.error(
        "Error reassigning phone numbers after credit purchase:",
        error
      );
      throw error;
    }
  }

  /**
   * Get enforcement status for a client
   * @param {string} clientId - Client user ID
   * @returns {Promise<Object>} Enforcement status
   */
  static async getEnforcementStatus(clientId) {
    try {
      // Get current usage
      const usage = await UsageService.getClientUsage(clientId);

      // Get unassigned phone numbers
      const { candidates } = await UsageService.getReassignmentCandidates(
        clientId
      );

      // Check if client can make calls
      const canMakeCalls = await UsageService.canClientMakeCalls(clientId);

      return {
        clientId,
        usage,
        canMakeCalls: canMakeCalls.canMakeCalls,
        unassignedPhoneNumbers: candidates.length,
        enforcementStatus: canMakeCalls.canMakeCalls ? "active" : "enforced",
        message: canMakeCalls.canMakeCalls
          ? "Client can make calls"
          : "Phone numbers unassigned due to usage limits",
      };
    } catch (error) {
      console.error("Error getting enforcement status:", error);
      throw error;
    }
  }

  /**
   * Get enforcement statistics for an agency
   * @param {string} agencyId - Agency user ID
   * @returns {Promise<Object>} Enforcement statistics
   */
  static async getEnforcementStatistics(agencyId) {
    try {
      // Get all clients for this agency
      const User = require("../models/user");
      const clients = await User.find({ agencyId, role: "client" }).select(
        "_id email"
      );

      const statistics = {
        totalClients: clients.length,
        activeClients: 0,
        enforcedClients: 0,
        totalUnassignedPhoneNumbers: 0,
        clientsWithUnassignedNumbers: 0,
      };

      // Check enforcement status for each client
      for (const client of clients) {
        try {
          const status = await this.getEnforcementStatus(client._id);

          if (status.canMakeCalls) {
            statistics.activeClients++;
          } else {
            statistics.enforcedClients++;
          }

          if (status.unassignedPhoneNumbers > 0) {
            statistics.totalUnassignedPhoneNumbers +=
              status.unassignedPhoneNumbers;
            statistics.clientsWithUnassignedNumbers++;
          }
        } catch (error) {
          console.error(
            `Error getting enforcement status for client ${client._id}:`,
            error
          );
        }
      }

      return statistics;
    } catch (error) {
      console.error("Error getting enforcement statistics:", error);
      throw error;
    }
  }

  /**
   * Manual enforcement trigger (for admin use)
   * @param {string} clientId - Client user ID
   * @param {string} assistantId - Assistant ID (optional)
   * @returns {Promise<Object>} Manual enforcement result
   */
  static async manualEnforcement(clientId, assistantId = null) {
    try {
      console.log(
        `Manual enforcement triggered for client ${clientId}${
          assistantId ? `, assistant ${assistantId}` : ""
        }`
      );

      if (assistantId) {
        // Enforce for specific assistant
        return await this.enforceUsageLimits(clientId, assistantId);
      } else {
        // Enforce for all assistants of the client
        const Agent = require("../models/agent");
        const agents = await Agent.find({ createdBy: clientId }).select(
          "agentId"
        );

        const results = [];
        for (const agent of agents) {
          const result = await this.enforceUsageLimits(clientId, agent.agentId);
          results.push({
            assistantId: agent.agentId,
            result,
          });
        }

        return {
          action: "manual_enforcement",
          reason: "Admin triggered enforcement",
          results,
          totalAgents: agents.length,
        };
      }
    } catch (error) {
      console.error("Error in manual enforcement:", error);
      throw error;
    }
  }
}

module.exports = UsageEnforcementService;
