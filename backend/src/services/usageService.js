const ClientUsage = require("../models/ClientUsage");
const Agent = require("../models/agent");
const User = require("../models/user");
const Subscription = require("../models/Subscription");
const PhoneNumber = require("../models/phoneNumber");
const KnowledgeBase = require("../models/knowledgeBase");
const Tool = require("../models/tool");
const File = require("../models/file");
const PhoneNumberService = require("./phoneNumberService");
const { triggerAutoRecharge } = require("../controllers/creditPurchaseController");

class UsageService {
  /**
   * Track call minutes for a specific agent
   * @param {string} assistantId - VAPI assistant ID
   * @param {number} minutes - Call duration in minutes
   * @returns {Promise<Object>} Usage tracking result
   */
  static async trackCallMinutes(assistantId, minutes) {
    try {
      console.log(`Tracking ${minutes} minutes for assistant ${assistantId}`);

      // 1. Find the agent by assistantId
      const agent = await Agent.findOne({ agentId: assistantId });
      if (!agent) {
        throw new Error(`Agent not found for assistant ID: ${assistantId}`);
      }

      // 2. Get the client who owns this agent
      const client = await User.findById(agent.createdBy);
      if (!client || client.role !== "client") {
        throw new Error(`Client not found for agent: ${assistantId}`);
      }

      // 3. Get the agency that manages this client
      const agency = await User.findById(client.agencyId);
      if (!agency || agency.role !== "agency") {
        throw new Error(`Agency not found for client: ${client._id}`);
      }

      // 4. Get subscription and plan details for credit pricing
      const subscription = await Subscription.findOne({
        client_id: client._id,
        status: { $in: ["active", "trialing", "past_due"] },
        plan_type: "client_plan",
      }).populate("client_plan_id");

      const planLimits = subscription?.client_plan_id?.limits || {
        monthly_minutes: 0,
      };
      const creditPricing = subscription?.client_plan_id
        ?.addon_credit_pricing || {
        price_per_minute: 150, // Default $1.50 per minute
      };

      // 5. Get or create usage record for current billing period
      const currentBillingPeriod = ClientUsage.getCurrentBillingPeriod();
      const usage = await ClientUsage.getOrCreateUsage(
        client._id,
        agency._id,
        currentBillingPeriod
      );

      // 6. Calculate how many minutes can be covered by monthly plan
      const monthlyRemaining = Math.max(
        0,
        planLimits.monthly_minutes - usage.monthly_plan.minutes_used
      );
      const monthlyMinutesToUse = Math.min(minutes, monthlyRemaining);
      const remainingMinutes = minutes - monthlyMinutesToUse;

      // 7. Use monthly plan first
      if (monthlyMinutesToUse > 0) {
        await usage.addUsage(monthlyMinutesToUse);
        await usage.save();
      }

      // 8. If there are remaining minutes, use credits
      let creditsUsed = 0;
      if (remainingMinutes > 0) {
        // Calculate credits needed (convert minutes to credits)
        const creditsNeeded = remainingMinutes; // 1 minute = 1 credit (simplified for now)
        const availableCredits = client.credits?.balance || 0;

        console.log("Credit usage check:", {
          remainingMinutes,
          creditsNeeded,
          availableCredits,
          hasCredits: !!client.credits,
        });

        if (client.credits && availableCredits > 0) {
          // Use whatever credits are available (even if not enough for all minutes)
          const creditsToUse = Math.min(creditsNeeded, availableCredits);
          const oldBalance = client.credits.balance;

          client.credits.balance -= creditsToUse;
          client.credits.totalUsed += creditsToUse;
          client.credits.lastUpdated = new Date();
          await client.save();

          creditsUsed = creditsToUse;

          console.log(
            `Used ${creditsUsed} credits for ${remainingMinutes} minutes. Balance: ${oldBalance} → ${client.credits.balance}`
          );

          // Check and trigger auto-recharge if balance is below threshold
          if (client.credits.balance < (client.credits.autoRecharge?.threshold || 0)) {
            setImmediate(async () => {
              try {
                const rechargeResult = await triggerAutoRecharge(client._id);
                if (rechargeResult.triggered) {
                  console.log(
                    `Auto-recharge triggered for client ${client._id}: Charged $${rechargeResult.amount}`
                  );
                }
              } catch (error) {
                console.error(`Auto-recharge error for client ${client._id}:`, error);
                // Don't fail the usage tracking if auto-recharge fails
              }
            });
          }

          if (creditsToUse < creditsNeeded) {
            console.log(
              `Note: Only ${creditsToUse} credits available, ${
                creditsNeeded - creditsToUse
              } minutes will be overage`
            );
          }
        } else {
          // No credits available - all remaining minutes will be overage
          console.log(
            `No credits available. All ${remainingMinutes} minutes will be overage`
          );

          // Check and trigger auto-recharge if balance is below threshold (even with 0 credits)
          if (
            client.credits &&
            client.credits.autoRecharge?.enabled &&
            availableCredits < (client.credits.autoRecharge?.threshold || 0)
          ) {
            setImmediate(async () => {
              try {
                const rechargeResult = await triggerAutoRecharge(client._id);
                if (rechargeResult.triggered) {
                  console.log(
                    `Auto-recharge triggered for client ${client._id} (0 balance): Charged $${rechargeResult.amount}`
                  );
                }
              } catch (error) {
                console.error(`Auto-recharge error for client ${client._id}:`, error);
                // Don't fail the usage tracking if auto-recharge fails
              }
            });
          }
        }
      }

      // 9. Get updated usage summary
      const usageSummary = usage.getUsageSummary();

      console.log(`Usage tracked successfully:`, {
        clientId: client._id,
        assistantId,
        minutes,
        monthlyMinutesUsed: monthlyMinutesToUse,
        creditsUsed,
        remainingMinutes,
        usageSummary,
        clientCreditsBalance: client.credits?.balance || 0,
      });

      return {
        success: true,
        clientId: client._id,
        agencyId: agency._id,
        assistantId,
        minutes,
        monthlyMinutesUsed: monthlyMinutesToUse,
        creditsUsed,
        remainingMinutes,
        usageSummary,
        status: usage.status,
        clientCreditsBalance: client.credits?.balance || 0,
      };
    } catch (error) {
      console.error("Error tracking call minutes:", error);
      throw error;
    }
  }

  /**
   * Get client usage - all resources or specific service (smart queries)
   * @param {string} clientId - Client user ID
   * @param {string} serviceType - Optional service type (voice_agents, phone_numbers, etc.)
   * @returns {Promise<Object>} Usage data
   */
  static async getClientUsage(clientId, serviceType = null) {
    try {
      if (serviceType) {
        // Query ONLY the specific service (faster, more efficient)
        return await this.getSpecificServiceUsage(clientId, serviceType);
      } else {
        // Query ALL services (current behavior)
        return await this.getAllServicesUsage(clientId);
      }
    } catch (error) {
      console.error("Error getting client usage:", error);
      throw error;
    }
  }

  /**
   * Get usage for a specific service only (optimized)
   * @param {string} clientId - Client user ID
   * @param {string} serviceType - Service type
   * @returns {Promise<Object>} Specific service usage
   */
  static async getSpecificServiceUsage(clientId, serviceType) {
    // Get plan limits from subscription
    const subscription = await Subscription.findOne({
      client_id: clientId,
      status: { $in: ["active", "trialing", "past_due"] },
      plan_type: "client_plan",
    }).populate("client_plan_id");

    const planLimits = subscription?.client_plan_id?.limits || {
      voice_agents: 0,
      phone_numbers: 0,
      knowledge_bases: 0,
      functions: 0,
      files: 0,
      monthly_minutes: 0,
    };

    let used = 0;
    let limit = planLimits[serviceType] || 0;

    // Query ONLY the specific service
    switch (serviceType) {
      case "voice_agents":
        used = await Agent.countDocuments({
          createdBy: clientId,
          isActive: true,
        });
        break;

      case "phone_numbers":
        used = await PhoneNumber.countDocuments({
          purchasedBy: clientId,
          isActive: true,
        });
        break;

      case "knowledge_bases":
        used = await KnowledgeBase.countDocuments({
          createdBy: clientId,
          isActive: true,
        });
        break;

      case "functions":
        used = await Tool.countDocuments({
          createdBy: clientId,
          isActive: true,
        });
        break;

      case "files":
        used = await File.countDocuments({
          uploadedBy: clientId,
          isActive: true,
        });
        break;

      case "monthly_minutes":
        const currentBillingPeriod = ClientUsage.getCurrentBillingPeriod();
        const usage = await ClientUsage.findOne({
          client_id: clientId,
          billing_period: currentBillingPeriod,
          is_active: true,
        });

        const callUsage = usage
          ? usage.getUsageSummary()
          : {
              monthly_plan: { limit: 0, used: 0, remaining: 0 },
              total: { limit: 0, used: 0, remaining: 0 },
              status: "active",
              reset_date: null,
            };

        used = callUsage.total.used;
        limit = planLimits.monthly_minutes;
        break;

      default:
        throw new Error(`Invalid service type: ${serviceType}`);
    }

    const remaining = Math.max(0, limit - used);

    return {
      used,
      limit,
      remaining,
      canCreate: remaining > 0,
      addonCredits: 0, // TODO: Add addon credits logic if needed
      message: this.generateUsageMessage(serviceType, {
        used,
        limit,
        remaining,
      }),
    };
  }

  /**
   * Get usage for all services (current behavior)
   * @param {string} clientId - Client user ID
   * @returns {Promise<Object>} All services usage
   */
  static async getAllServicesUsage(clientId) {
    const currentBillingPeriod = ClientUsage.getCurrentBillingPeriod();
    const usage = await ClientUsage.findOne({
      client_id: clientId,
      billing_period: currentBillingPeriod,
      is_active: true,
    });

    // Get existing call usage
    const callUsage = usage
      ? usage.getUsageSummary()
      : {
          monthly_plan: { limit: 0, used: 0, remaining: 0 },
          total: { limit: 0, used: 0, remaining: 0 },
          status: "active",
          reset_date: null,
        };

    // Get ALL resource counts (current behavior)
    const voiceAgentsCount = await Agent.countDocuments({
      createdBy: clientId,
      isActive: true,
    });

    const phoneNumbersCount = await PhoneNumber.countDocuments({
      purchasedBy: clientId,
      isActive: true,
    });

    const knowledgeBasesCount = await KnowledgeBase.countDocuments({
      createdBy: clientId,
      isActive: true,
    });

    const functionsCount = await Tool.countDocuments({
      createdBy: clientId,
      isActive: true,
    });

    const filesCount = await File.countDocuments({
      uploadedBy: clientId,
      isActive: true,
    });

    // Get plan limits from subscription
    const subscription = await Subscription.findOne({
      client_id: clientId,
      status: { $in: ["active", "trialing", "past_due"] },
      plan_type: "client_plan",
    }).populate("client_plan_id");

    const planLimits = subscription?.client_plan_id?.limits || {
      voice_agents: 0,
      phone_numbers: 0,
      knowledge_bases: 0,
      functions: 0,
      files: 0,
      monthly_minutes: 0,
    };

    // Update call usage with plan limits
    const updatedCallUsage = {
      ...callUsage,
      monthly_plan: {
        ...callUsage.monthly_plan,
        limit: planLimits.monthly_minutes,
        remaining: Math.max(
          0,
          planLimits.monthly_minutes - callUsage.monthly_plan.used
        ),
      },
      total: {
        ...callUsage.total,
        limit: planLimits.monthly_minutes,
        remaining: Math.max(
          0,
          planLimits.monthly_minutes - callUsage.total.used
        ),
      },
    };

    // Build resource usage data with remaining counts
    const resourceUsage = {
      voice_agents: {
        used: voiceAgentsCount,
        limit: planLimits.voice_agents,
        remaining: Math.max(0, planLimits.voice_agents - voiceAgentsCount),
      },
      phone_numbers: {
        used: phoneNumbersCount,
        limit: planLimits.phone_numbers,
        remaining: Math.max(0, planLimits.phone_numbers - phoneNumbersCount),
      },
      knowledge_bases: {
        used: knowledgeBasesCount,
        limit: planLimits.knowledge_bases,
        remaining: Math.max(
          0,
          planLimits.knowledge_bases - knowledgeBasesCount
        ),
      },
      functions: {
        used: functionsCount,
        limit: planLimits.functions,
        remaining: Math.max(0, planLimits.functions - functionsCount),
      },
      files: {
        used: filesCount,
        limit: planLimits.files,
        remaining: Math.max(0, planLimits.files - filesCount),
      },
      monthly_minutes: {
        used: updatedCallUsage.total.used,
        limit: updatedCallUsage.total.limit,
        remaining: updatedCallUsage.total.remaining,
      },
    };

    return {
      // Updated call usage with correct limits
      ...updatedCallUsage,

      // Resource usage
      resources: resourceUsage,

      // Plan info
      plan: {
        name: subscription?.client_plan_id?.name || "No Active Plan",
        limits: planLimits,
      },
    };
  }

  /**
   * Generate usage message for specific service
   * @param {string} serviceType - Service type
   * @param {Object} usage - Usage data
   * @returns {string} Usage message
   */
  static generateUsageMessage(serviceType, usage) {
    const serviceNames = {
      voice_agents: "voice agents",
      phone_numbers: "phone numbers",
      knowledge_bases: "knowledge bases",
      functions: "functions",
      files: "files",
      monthly_minutes: "monthly minutes",
    };

    const serviceName = serviceNames[serviceType] || serviceType;

    if (usage.remaining > 0) {
      return `You can create ${usage.remaining} more ${serviceName}`;
    } else {
      return `You have reached your ${serviceName} limit`;
    }
  }

  /**
   * Get usage for all clients of an agency
   * @param {string} agencyId - Agency user ID
   * @param {string} billingPeriod - Optional billing period (YYYY-MM)
   * @returns {Promise<Array>} Array of client usage records
   */
  static async getAgencyUsage(agencyId, billingPeriod = null) {
    try {
      const period = billingPeriod || ClientUsage.getCurrentBillingPeriod();

      const usageRecords = await ClientUsage.find({
        agency_id: agencyId,
        billing_period: period,
        is_active: true,
      }).populate("client_id", "email");

      return usageRecords.map((usage) => ({
        clientId: usage.client_id._id,
        clientEmail: usage.client_id.email,
        usage: usage.getUsageSummary(),
      }));
    } catch (error) {
      console.error("Error getting agency usage:", error);
      throw error;
    }
  }

  /**
   * Check if client can make calls (usage limits)
   * @param {string} clientId - Client user ID
   * @returns {Promise<Object>} Usage status and can make calls
   */
  static async canClientMakeCalls(clientId) {
    try {
      const usage = await this.getClientUsage(clientId);

      const canMakeCalls = usage.status === "active";

      return {
        canMakeCalls,
        usage,
        message: canMakeCalls
          ? "Client can make calls"
          : "Usage limit exceeded",
      };
    } catch (error) {
      console.error("Error checking if client can make calls:", error);
      throw error;
    }
  }

  /**
   * Reset monthly usage for all clients (called by cron job)
   * @param {string} billingPeriod - Billing period to reset (YYYY-MM)
   * @returns {Promise<Object>} Reset results
   */
  static async resetMonthlyUsage(billingPeriod) {
    try {
      console.log(`Resetting monthly usage for period: ${billingPeriod}`);

      const result = await ClientUsage.updateMany(
        {
          billing_period: billingPeriod,
          is_active: true,
        },
        {
          $set: {
            "monthly_plan.minutes_used": 0,
            "usage_breakdown.monthly_plan_used": 0,
            "usage_breakdown.overage_used": 0,
            status: "active",
          },
        }
      );

      console.log(`Reset ${result.modifiedCount} usage records`);

      return {
        success: true,
        billingPeriod,
        recordsReset: result.modifiedCount,
      };
    } catch (error) {
      console.error("Error resetting monthly usage:", error);
      throw error;
    }
  }

  /**
   * Get usage statistics for dashboard
   * @param {string} agencyId - Agency user ID
   * @returns {Promise<Object>} Usage statistics
   */
  static async getUsageStatistics(agencyId) {
    try {
      const currentPeriod = ClientUsage.getCurrentBillingPeriod();

      const stats = await ClientUsage.aggregate([
        {
          $match: {
            agency_id: agencyId,
            billing_period: currentPeriod,
            is_active: true,
          },
        },
        {
          $group: {
            _id: null,
            totalClients: { $sum: 1 },
            totalMinutesUsed: { $sum: "$monthly_plan.minutes_used" },
            totalAddonUsed: { $sum: 0 }, // No longer tracking addon credits
            totalOverage: { $sum: 0 }, // No longer tracking overage
            clientsAtLimit: {
              $sum: {
                $cond: [{ $eq: ["$status", "limit_exceeded"] }, 1, 0],
              },
            },
          },
        },
      ]);

      return (
        stats[0] || {
          totalClients: 0,
          totalMinutesUsed: 0,
          totalAddonUsed: 0,
          totalOverage: 0,
          clientsAtLimit: 0,
        }
      );
    } catch (error) {
      console.error("Error getting usage statistics:", error);
      throw error;
    }
  }

  /**
   * Check if usage limits are exceeded for a client
   * @param {string} clientId - Client user ID
   * @param {string} assistantId - Assistant ID (optional, for logging)
   * @returns {Promise<Object>} Usage limit check result
   */
  static async checkUsageLimits(clientId, assistantId = null) {
    try {
      // 1. Get current usage (monthly plan)
      const usage = await this.getClientUsage(clientId);

      // 2. Get client's credit balance
      const client = await User.findById(clientId);
      const creditBalance = client?.credits?.balance || 0;

      // 3. Check if monthly plan is exceeded
      const monthlyExceeded = usage.status === "limit_exceeded";

      // 4. Determine if limits are truly exceeded (monthly exceeded AND no credits)
      const isExceeded = monthlyExceeded && creditBalance <= 0;

      console.log(
        `Usage limit check for client ${clientId}${
          assistantId ? `, assistant ${assistantId}` : ""
        }:`,
        {
          monthlyStatus: usage.status,
          monthlyExceeded,
          creditBalance,
          isExceeded,
          totalUsed: usage.total.used,
          totalLimit: usage.total.limit,
          remaining: usage.total.remaining,
          canUseCredits: creditBalance > 0,
        }
      );

      return {
        isExceeded,
        monthlyExceeded,
        creditBalance,
        usage,
        message: isExceeded
          ? "Usage limit exceeded and no credits available - phone numbers will be unassigned"
          : monthlyExceeded && creditBalance > 0
          ? "Monthly limit exceeded but credits available - calls can continue"
          : "Usage within limits",
      };
    } catch (error) {
      console.error("Error checking usage limits:", error);
      throw error;
    }
  }

  /**
   * Get all phone numbers assigned to an assistant
   * @param {string} assistantId - Assistant ID
   * @returns {Promise<Array>} Array of phone number IDs
   */
  static async getPhoneNumbersForAssistant(assistantId) {
    try {
      const agent = await Agent.findOne({ agentId: assistantId });

      if (!agent) {
        console.log(`Agent not found for assistant ID: ${assistantId}`);
        return { phoneNumberIds: [], phoneNumbers: [] };
      }

      // Find phone numbers assigned to this agent using the agent's ObjectId
      const phoneNumbers = await PhoneNumber.find({
        "assignedTo.agentId": agent._id,
        isAssigned: true,
      }).select("vapiPhoneNumberId phoneNumber");

      const phoneNumberIds = phoneNumbers
        .map((pn) => pn.vapiPhoneNumberId)
        .filter(Boolean);

      console.log(
        `Found ${phoneNumberIds.length} phone numbers assigned to assistant ${assistantId} (agent: ${agent._id})`
      );

      return {
        phoneNumberIds,
        phoneNumbers: phoneNumbers.map((pn) => ({
          id: pn.vapiPhoneNumberId,
          number: pn.phoneNumber,
        })),
      };
    } catch (error) {
      console.error("Error getting phone numbers for assistant:", error);
      throw error;
    }
  }

  /**
   * Handle usage limit exceeded by unassigning ALL phone numbers for the client
   * @param {string} clientId - Client user ID
   * @param {string} assistantId - Assistant ID (for logging purposes)
   * @returns {Promise<Object>} Unassignment result
   */
  static async handleUsageLimitExceeded(clientId, assistantId) {
    try {
      console.log(
        `Handling usage limit exceeded for client ${clientId}, assistant ${assistantId}`
      );

      // Use the unified PhoneNumberService method
      const result = await PhoneNumberService.unassignAllPhoneNumbers(
        clientId,
        "usage_limit_exceeded",
        clientId // Use client credentials for usage limit enforcement
      );

      console.log(
        `Usage limit enforcement completed for assistant ${assistantId}:`,
        {
          totalPhoneNumbers: result.totalPhoneNumbers,
          successfulUnassignments: result.successfulUnassignments,
          failedUnassignments: result.failedUnassignments,
        }
      );

      return {
        success: result.success,
        assistantId,
        totalPhoneNumbers: result.totalPhoneNumbers,
        successfulUnassignments: result.successfulUnassignments,
        failedUnassignments: result.failedUnassignments,
        results: result.results,
        errors: result.errors,
        message: result.message,
      };
    } catch (error) {
      console.error("Error handling usage limit exceeded:", error);
      throw error;
    }
  }

  /**
   * Check for unassigned phone numbers that can be reassigned after credit purchase
   * @param {string} clientId - Client user ID
   * @param {string} assistantId - Assistant ID (optional, if null checks all assistants)
   * @returns {Promise<Object>} Reassignment candidates
   */
  static async getReassignmentCandidates(clientId, assistantId = null) {
    try {
      const query = {
        purchasedBy: clientId,
        isAssigned: false,
        unassignedReason: "usage_limit_exceeded",
      };

      if (assistantId) {
        query.assignedTo = assistantId;
      }

      const unassignedNumbers = await PhoneNumber.find(query)
        .populate("previouslyAssignedTo.agentId", "agentId name")
        .select(
          "vapiPhoneNumberId phoneNumber assignedTo unassignedAt previouslyAssignedTo"
        );

      console.log(
        `Found ${unassignedNumbers.length} unassigned phone numbers for reassignment`
      );

      return {
        candidates: unassignedNumbers.map((pn) => ({
          phoneNumberId: pn.vapiPhoneNumberId,
          phoneNumber: pn.phoneNumber,
          assignedTo: pn.assignedTo,
          unassignedAt: pn.unassignedAt,
          previouslyAssignedTo: pn.previouslyAssignedTo,
          previousAgentName:
            pn.previouslyAssignedTo?.agentId?.name || "Unknown",
          previousAgentId: pn.previouslyAssignedTo?.agentId?.agentId || null,
        })),
        totalCandidates: unassignedNumbers.length,
      };
    } catch (error) {
      console.error("Error getting reassignment candidates:", error);
      throw error;
    }
  }
}

// Enhanced middleware using smart queries
function clientPlanLimit(limitType) {
  return async (req, res, next) => {
    try {
      const user = req.user;
      if (!user || user.role !== "client") {
        return next(); // Only applies to clients
      }

      // Use smart query - only checks the specific service
      const serviceUsage = await UsageService.getClientUsage(
        user._id,
        limitType
      );

      if (!serviceUsage.canCreate) {
        return res.status(403).json({
          error: serviceUsage.message,
          usage: serviceUsage,
        });
      }

      next();
    } catch (err) {
      console.error("Client plan limit middleware error:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  };
}

module.exports = UsageService;
