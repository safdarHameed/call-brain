/**
 * Phone Number Service
 * Handles phone number assignment, unassignment, validation, and related operations
 */

const PhoneNumber = require("../models/phoneNumber");
const Agent = require("../models/agent");
const User = require("../models/user");
const CredentialService = require("./credentialService");
const RetellPhoneNumberAdapter = require("./retell/retellPhoneNumberAdapter");
const VapiPhoneNumberAdapter = require("./vapi/vapiPhoneNumberAdapter");


class PhoneNumberService {
  /**
   * Validate phone number ownership
   * @param {string} phoneNumberSid - Phone number SID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Phone number object
   */
  static async validatePhoneNumberOwnership(phoneNumberSid, userId) {
    try {
      const phoneNumber = await PhoneNumber.findOne({ phoneNumberSid });

      if (!phoneNumber) {
        throw new Error("Phone number not found in the system");
      }

      if (phoneNumber.purchasedBy.toString() !== userId) {
        throw new Error("Access denied: Phone number not owned by user");
      }

      return phoneNumber;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Validate agent access
   * @param {string} agentId - Agent ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Agent object
   */
  static async validateAgentAccess(agentId, userId) {
    try {
      const aiCredentials = await CredentialService.getAIProviderCredentials(
        userId
      );

      const agent = await Agent.findOne({
        agentId: agentId,
        createdBy: userId,
        isActive: true,
        provider: aiCredentials.provider,
      });

      if (!agent) {
        throw new Error("Agent not found or access denied");
      }

      return agent;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Validate assignment state
   * @param {Object} phoneNumber - Phone number object
   * @param {string} operation - Operation type ('assign', 'unassign', 'reassign')
   */
  static async validateAssignmentState(phoneNumber, operation) {
    if (operation === "assign" && phoneNumber.isAssigned) {
      throw new Error("Phone number is already assigned to an agent");
    }

    if (operation === "unassign" && !phoneNumber.isAssigned) {
      throw new Error("Phone number is not currently assigned to any agent");
    }

    if (operation === "reassign" && phoneNumber.isAssigned) {
      throw new Error("Phone number is already assigned to an agent");
    }
  }

  /**
   * Get phone number by SID
   * @param {string} phoneNumberSid - Phone number SID
   * @returns {Promise<Object>} Phone number object
   */
  static async getPhoneNumberBySid(phoneNumberSid) {
    const phoneNumber = await PhoneNumber.findOne({ phoneNumberSid });
    if (!phoneNumber) {
      throw new Error("Phone number not found");
    }
    return phoneNumber;
  }

  /**
   * Get agent by ID
   * @param {string} agentId - Agent ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Agent object
   */
  static async getAgentById(agentId, userId) {
    return await this.validateAgentAccess(agentId, userId);
  }

  /**
   * Update phone number assignment in database
   * @param {Object} phoneNumber - Phone number object
   * @param {Object} assignmentData - Assignment data to update
   * @returns {Promise<Object>} Updated phone number
   */
  static async updatePhoneNumberAssignment(phoneNumber, assignmentData) {
    Object.assign(phoneNumber, assignmentData);
    return await phoneNumber.save();
  }

  /**
   * Perform assignment based on AI provider
   * @param {Object} phoneNumber - Phone number object
   * @param {Object} agent - Agent object
   * @param {Object} aiCredentials - AI provider credentials
   * @returns {Promise<Object>} Provider-specific result
   */
  static async performProviderAssignment(
    phoneNumber,
    inboundAgent,
    outboundAgent,
    aiCredentials
  ) {
    const { provider, apiKey } = aiCredentials;

    if (provider === "retell") {
      return await this.assignToRetellAgent(
        phoneNumber,
        inboundAgent,
        outboundAgent,
        apiKey
      );
    } else if (provider === "vapi") {
      // Vapi only supports single assistant, use inbound agent
      return await this.assignToVapiAssistant(phoneNumber, inboundAgent, apiKey);
    } else {
      throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  /**
   * Assign phone number to Retell agent(s)
   * @param {Object} phoneNumber - Phone number object
   * @param {Object} inboundAgent - Inbound agent object
   * @param {Object} outboundAgent - Outbound agent object
   * @param {string} apiKey - Retell API key
   * @returns {Promise<Object>} Assignment result
   */
  static async assignToRetellAgent(
    phoneNumber,
    inboundAgent,
    outboundAgent,
    apiKey
  ) {
    const retellAdapter = new RetellPhoneNumberAdapter(apiKey);

    // Create nickname based on which agents are assigned
    let nickname = "";
    if (inboundAgent && outboundAgent) {
      if (inboundAgent.agentId === outboundAgent.agentId) {
        nickname = `Agent ${inboundAgent.agentId} - ${phoneNumber.phoneNumber}`;
      } else {
        nickname = `Inbound: ${inboundAgent.agentId}, Outbound: ${outboundAgent.agentId} - ${phoneNumber.phoneNumber}`;
      }
    } else if (inboundAgent) {
      nickname = `Inbound: ${inboundAgent.agentId} - ${phoneNumber.phoneNumber}`;
    } else if (outboundAgent) {
      nickname = `Outbound: ${outboundAgent.agentId} - ${phoneNumber.phoneNumber}`;
    } else {
      nickname = `Phone ${phoneNumber.phoneNumber}`;
    }

    // Set agent versions to null to use the latest published version
    // According to Retell API docs, setting version to null uses the latest version
    // Set agent IDs to null if agent is not provided (disables that direction)
    const assignmentPayload = {
      inbound_agent_id: inboundAgent ? inboundAgent.agentId : null,
      outbound_agent_id: outboundAgent ? outboundAgent.agentId : null,
      nickname,
    };

    // Only set version if agent is provided (null version means use latest)
    if (inboundAgent) {
      assignmentPayload.inbound_agent_version = null; // Use latest version
    }
    if (outboundAgent) {
      assignmentPayload.outbound_agent_version = null; // Use latest version
    }

    // Add country restrictions - always send them (null means all countries allowed)
    // Retell API expects: allowed_inbound_country_list and allowed_outbound_country_list
    // Always include these fields to ensure previous restrictions are cleared if needed
    if (
      phoneNumber.inboundAllowedCountries &&
      Array.isArray(phoneNumber.inboundAllowedCountries) &&
      phoneNumber.inboundAllowedCountries.length > 0
    ) {
      assignmentPayload.allowed_inbound_country_list = phoneNumber.inboundAllowedCountries;
    } else {
      // Explicitly set to null to allow all countries (clears any existing restrictions)
      assignmentPayload.allowed_inbound_country_list = null;
    }
    
    if (
      phoneNumber.outboundAllowedCountries &&
      Array.isArray(phoneNumber.outboundAllowedCountries) &&
      phoneNumber.outboundAllowedCountries.length > 0
    ) {
      assignmentPayload.allowed_outbound_country_list = phoneNumber.outboundAllowedCountries;
    } else {
      // Explicitly set to null to allow all countries (clears any existing restrictions)
      assignmentPayload.allowed_outbound_country_list = null;
    }

    const result = await retellAdapter.assignAgentToPhoneNumber(
      phoneNumber.phoneNumber,
      assignmentPayload
    );

    if (!result.success) {
      throw new Error(`Assignment failed: ${result.error}`);
    }

    return {
      provider: "retell",
      phoneNumber: phoneNumber.phoneNumber,
      agentAssignment: {
        inbound_agent_id: inboundAgent ? inboundAgent.agentId : null,
        outbound_agent_id: outboundAgent ? outboundAgent.agentId : null,
        inbound_agent_version: inboundAgent ? null : undefined, // Latest version if agent exists
        outbound_agent_version: outboundAgent ? null : undefined, // Latest version if agent exists
        assigned: !!(inboundAgent || outboundAgent), // Assigned if at least one agent exists
      },
    };
  }

  /**
   * Assign phone number to Vapi assistant
   * @param {Object} phoneNumber - Phone number object
   * @param {Object} agent - Agent object
   * @param {string} apiKey - Vapi API key
   * @returns {Promise<Object>} Assignment result
   */
  static async assignToVapiAssistant(phoneNumber, agent, apiKey) {
    if (!phoneNumber.vapiPhoneNumberId) {
      throw new Error("Vapi phone number ID not found");
    }

    const vapiAdapter = new VapiPhoneNumberAdapter(apiKey);

    const result = await vapiAdapter.assignAssistantToPhoneNumber(
      phoneNumber.vapiPhoneNumberId,
      { assistantId: agent.agentId }
    );

    if (!result.success) {
      throw new Error(`Assignment failed: ${result.error}`);
    }

    return {
      provider: "vapi",
      phoneNumber: phoneNumber.phoneNumber,
      assistantAssignment: {
        assistantId: agent.agentId,
        assigned: true,
      },
    };
  }

  /**
   * Perform unassignment based on AI provider
   * @param {Object} phoneNumber - Phone number object
   * @param {Object} aiCredentials - AI provider credentials
   * @returns {Promise<Object>} Provider-specific result
   */
  static async performProviderUnassignment(phoneNumber, aiCredentials) {
    const { provider, apiKey } = aiCredentials;

    if (provider === "retell") {
      return await this.unassignFromRetellAgent(phoneNumber, apiKey);
    } else if (provider === "vapi") {
      return await this.unassignFromVapiAssistant(phoneNumber, apiKey);
    } else {
      throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  /**
   * Unassign phone number from Retell agent
   * @param {Object} phoneNumber - Phone number object
   * @param {string} apiKey - Retell API key
   * @returns {Promise<Object>} Unassignment result
   */
  static async unassignFromRetellAgent(phoneNumber, apiKey) {
    const retellAdapter = new RetellPhoneNumberAdapter(apiKey);

    const result = await retellAdapter.unassignAgentFromPhoneNumber(
      phoneNumber.phoneNumber,
      {
        unassignInbound: true,
        unassignOutbound: true,
      }
    );

    if (!result.success) {
      throw new Error(`Unassignment failed: ${result.error}`);
    }

    return {
      provider: "retell",
      phoneNumber: phoneNumber.phoneNumber,
      agentAssignment: {
        inbound_agent_id: null,
        outbound_agent_id: null,
        assigned: false,
      },
    };
  }

  /**
   * Unassign phone number from Vapi assistant
   * @param {Object} phoneNumber - Phone number object
   * @param {string} apiKey - Vapi API key
   * @returns {Promise<Object>} Unassignment result
   */
  static async unassignFromVapiAssistant(phoneNumber, apiKey) {
    if (!phoneNumber.vapiPhoneNumberId) {
      throw new Error("Vapi phone number ID not found");
    }

    const vapiAdapter = new VapiPhoneNumberAdapter(apiKey);

    const result = await vapiAdapter.unassignAssistantFromPhoneNumber(
      phoneNumber.vapiPhoneNumberId
    );

    if (!result.success) {
      throw new Error(`Unassignment failed: ${result.error}`);
    }

    return {
      provider: "vapi",
      phoneNumber: phoneNumber.phoneNumber,
      assistantAssignment: {
        assistantId: null,
        assigned: false,
      },
    };
  }

  /**
   * Assign a phone number to an agent
   * @param {string} phoneNumberSid - Phone number SID
   * @param {string} agentId - Agent ID
   * @param {string} userId - User ID performing the assignment
   * @returns {Promise<Object>} Assignment result
   */
  static async assignToAgent(
    phoneNumberSid,
    agentId,
    userId,
    inboundAgentId = null,
    outboundAgentId = null,
    inboundAllowedCountries = null,
    outboundAllowedCountries = null
  ) {
    const UsageService = require("./usageService");
    try {
      // 1. Validate inputs
      const phoneNumber = await this.validatePhoneNumberOwnership(
        phoneNumberSid,
        userId
      );

      // Determine which agents to use
      // Inbound and outbound are independent - can be null to disable that direction
      // If agentId is provided (backward compatibility), use it for both only if inbound/outbound not specified
      // IMPORTANT: If inboundAgentId/outboundAgentId is explicitly null, use null (don't fall back to agentId)
      // Only fall back to agentId if the parameter was not provided at all (undefined)
      // When agentId is provided and inboundAgentId/outboundAgentId are undefined, use agentId for both
      const finalInboundAgentId = inboundAgentId !== undefined 
        ? inboundAgentId  // Use provided value (can be null to disable)
        : (agentId || null);  // Fall back to agentId only if not provided
      const finalOutboundAgentId = outboundAgentId !== undefined 
        ? outboundAgentId  // Use provided value (can be null to disable)
        : (agentId || null);  // Fall back to agentId only if not provided
      
      console.log('[Backend] assignToAgent - Agent IDs:', {
        agentId,
        inboundAgentId,
        outboundAgentId,
        finalInboundAgentId,
        finalOutboundAgentId
      });

      // Validate agent access only for agents that are provided (not null)
      let inboundAgent = null;
      let outboundAgent = null;
      
      console.log('[Backend] Before validation:', {
        finalInboundAgentId,
        finalOutboundAgentId,
        inboundAgentId,
        outboundAgentId,
        agentId
      });
      
      if (finalInboundAgentId) {
        inboundAgent = await this.validateAgentAccess(finalInboundAgentId, userId);
        console.log('[Backend] Inbound agent validated:', inboundAgent ? inboundAgent.agentId : 'null');
      }
      
      if (finalOutboundAgentId) {
        // Only validate separately if different from inbound
        if (finalOutboundAgentId === finalInboundAgentId) {
          outboundAgent = inboundAgent;
          console.log('[Backend] Outbound agent same as inbound, using inbound agent');
        } else {
          outboundAgent = await this.validateAgentAccess(finalOutboundAgentId, userId);
          console.log('[Backend] Outbound agent validated:', outboundAgent ? outboundAgent.agentId : 'null');
        }
      }
      
      console.log('[Backend] After validation:', {
        inboundAgent: inboundAgent ? inboundAgent.agentId : null,
        outboundAgent: outboundAgent ? outboundAgent.agentId : null
      });

      // 2. Validate assignment state - ensure phone number is not assigned to multiple agents
      // Get AI provider credentials first to determine provider
      const aiCredentials = await CredentialService.getAIProviderCredentials(userId);
      
      if (phoneNumber.isAssigned) {
        // Check if already assigned to different agent(s)
        if (aiCredentials.provider === "retell") {
          // For Retell: Check if inbound/outbound is assigned to different agents
          if (phoneNumber.inboundAgentId) {
            const currentInboundAgent = await Agent.findById(phoneNumber.inboundAgentId);
            if (currentInboundAgent && finalInboundAgentId && currentInboundAgent.agentId !== finalInboundAgentId) {
              throw new Error(
                `Phone number is already assigned to inbound agent "${currentInboundAgent.name || currentInboundAgent.agentId}". Please unassign it first before assigning to a different agent.`
              );
            }
          }
          
          if (phoneNumber.outboundAgentId) {
            const currentOutboundAgent = await Agent.findById(phoneNumber.outboundAgentId);
            if (currentOutboundAgent && finalOutboundAgentId && currentOutboundAgent.agentId !== finalOutboundAgentId) {
              throw new Error(
                `Phone number is already assigned to outbound agent "${currentOutboundAgent.name || currentOutboundAgent.agentId}". Please unassign it first before assigning to a different agent.`
              );
            }
          }
          
          // If trying to assign but phone number is already assigned and no agents provided, throw error
          if (!finalInboundAgentId && !finalOutboundAgentId && (phoneNumber.inboundAgentId || phoneNumber.outboundAgentId)) {
            throw new Error("Phone number is already assigned to agent(s). Please unassign it first.");
          }
          
          // For Retell: Check if the inbound agent is already assigned as inbound to another phone number
          if (finalInboundAgentId && inboundAgent) {
            const existingInboundPhoneNumber = await PhoneNumber.findOne({
              _id: { $ne: phoneNumber._id }, // Exclude current phone number
              purchasedBy: userId,
              aiProvider: "retell",
              isAssigned: true,
              inboundAgentId: inboundAgent._id, // Check by MongoDB ObjectId for inbound direction
            }).populate("inboundAgentId", "name agentId");
            
            if (existingInboundPhoneNumber) {
              throw new Error(
                `Agent "${inboundAgent.name || inboundAgent.agentId}" is already assigned as inbound agent to phone number "${existingInboundPhoneNumber.phoneNumber}". Each agent can only be assigned as inbound to one phone number at a time. Please unassign it from the other number first.`
              );
            }
          }
          
          // For Retell: Check if the outbound agent is already assigned as outbound to another phone number
          if (finalOutboundAgentId && outboundAgent) {
            const existingOutboundPhoneNumber = await PhoneNumber.findOne({
              _id: { $ne: phoneNumber._id }, // Exclude current phone number
              purchasedBy: userId,
              aiProvider: "retell",
              isAssigned: true,
              outboundAgentId: outboundAgent._id, // Check by MongoDB ObjectId for outbound direction
            }).populate("outboundAgentId", "name agentId");
            
            if (existingOutboundPhoneNumber) {
              throw new Error(
                `Agent "${outboundAgent.name || outboundAgent.agentId}" is already assigned as outbound agent to phone number "${existingOutboundPhoneNumber.phoneNumber}". Each agent can only be assigned as outbound to one phone number at a time. Please unassign it from the other number first.`
              );
            }
          }
        } else if (aiCredentials.provider === "vapi") {
          // For VAPI: Only one assistant (no separate inbound/outbound)
          // Use the agent ID that will be assigned (agentId or finalInboundAgentId)
          const agentIdToAssign = agentId || finalInboundAgentId;
          
          if (phoneNumber.assignedTo?.agentId && agentIdToAssign) {
            const currentAgent = await Agent.findById(phoneNumber.assignedTo.agentId);
            if (currentAgent && currentAgent.agentId !== agentIdToAssign) {
              throw new Error(
                `Phone number is already assigned to agent "${currentAgent.name || currentAgent.agentId}". Please unassign it first before assigning to a different agent.`
              );
            }
          }
          
          // Check if the agent is already assigned to another phone number (VAPI only allows one phone number per agent)
          if (agentIdToAssign && inboundAgent) {
            const existingPhoneNumber = await PhoneNumber.findOne({
              _id: { $ne: phoneNumber._id }, // Exclude current phone number
              purchasedBy: userId,
              aiProvider: "vapi",
              isAssigned: true,
              "assignedTo.agentId": inboundAgent._id, // Check by MongoDB ObjectId
            }).populate("assignedTo.agentId", "name agentId");
            
            if (existingPhoneNumber) {
              const existingAgent = existingPhoneNumber.assignedTo?.agentId;
              throw new Error(
                `Agent "${inboundAgent.name || inboundAgent.agentId}" is already assigned to phone number "${existingPhoneNumber.phoneNumber}". Each agent can only be assigned to one phone number at a time. Please unassign it from the other number first.`
              );
            }
          }
        }
      } else {
        // If not assigned, use standard validation
        await this.validateAssignmentState(phoneNumber, "assign");
        
        // For VAPI: Check if the agent is already assigned to another phone number
        if (aiCredentials.provider === "vapi") {
          const agentIdToAssign = agentId || finalInboundAgentId;
          if (agentIdToAssign && inboundAgent) {
            const existingPhoneNumber = await PhoneNumber.findOne({
              _id: { $ne: phoneNumber._id }, // Exclude current phone number
              purchasedBy: userId,
              aiProvider: "vapi",
              isAssigned: true,
              "assignedTo.agentId": inboundAgent._id, // Check by MongoDB ObjectId
            }).populate("assignedTo.agentId", "name agentId");
            
            if (existingPhoneNumber) {
              const existingAgent = existingPhoneNumber.assignedTo?.agentId;
              throw new Error(
                `Agent "${inboundAgent.name || inboundAgent.agentId}" is already assigned to phone number "${existingPhoneNumber.phoneNumber}". Each agent can only be assigned to one phone number at a time. Please unassign it from the other number first.`
              );
            }
          }
        } else if (aiCredentials.provider === "retell") {
          // For Retell: Check if the inbound agent is already assigned as inbound to another phone number
          if (finalInboundAgentId && inboundAgent) {
            const existingInboundPhoneNumber = await PhoneNumber.findOne({
              _id: { $ne: phoneNumber._id }, // Exclude current phone number
              purchasedBy: userId,
              aiProvider: "retell",
              isAssigned: true,
              inboundAgentId: inboundAgent._id, // Check by MongoDB ObjectId for inbound direction
            }).populate("inboundAgentId", "name agentId");
            
            if (existingInboundPhoneNumber) {
              throw new Error(
                `Agent "${inboundAgent.name || inboundAgent.agentId}" is already assigned as inbound agent to phone number "${existingInboundPhoneNumber.phoneNumber}". Each agent can only be assigned as inbound to one phone number at a time. Please unassign it from the other number first.`
              );
            }
          }
          
          // For Retell: Check if the outbound agent is already assigned as outbound to another phone number
          if (finalOutboundAgentId && outboundAgent) {
            const existingOutboundPhoneNumber = await PhoneNumber.findOne({
              _id: { $ne: phoneNumber._id }, // Exclude current phone number
              purchasedBy: userId,
              aiProvider: "retell",
              isAssigned: true,
              outboundAgentId: outboundAgent._id, // Check by MongoDB ObjectId for outbound direction
            }).populate("outboundAgentId", "name agentId");
            
            if (existingOutboundPhoneNumber) {
              throw new Error(
                `Agent "${outboundAgent.name || outboundAgent.agentId}" is already assigned as outbound agent to phone number "${existingOutboundPhoneNumber.phoneNumber}". Each agent can only be assigned as outbound to one phone number at a time. Please unassign it from the other number first.`
              );
            }
          }
        }
      }

      // 3. Check usage limits before allowing assignment
      // Only check for clients (phone numbers are owned by clients)
      const phoneNumberOwner = await User.findById(phoneNumber.purchasedBy);
      if (phoneNumberOwner && phoneNumberOwner.role === "client") {
        // Get the agent ID to check limits (use inbound agent for VAPI, or either for Retell)
        const agentIdForLimitCheck = inboundAgent?.agentId || outboundAgent?.agentId || null;
        const limitCheck = await UsageService.checkUsageLimits(
          phoneNumber.purchasedBy.toString(),
          agentIdForLimitCheck
        );
        
        if (limitCheck.isExceeded) {
          throw new Error(
            `Cannot assign phone number: Monthly usage limit exceeded and no credits available. ` +
            `Please purchase credits to continue using phone numbers. ` +
            `(Used: ${limitCheck.usage.total.used}/${limitCheck.usage.total.limit} minutes, Credits: ${limitCheck.creditBalance})`
          );
        }
      }

      // 4. AI provider credentials already retrieved above
      // Update country restrictions in database (only for Retell)
      if (aiCredentials.provider === "retell") {
        phoneNumber.inboundAllowedCountries =
          inboundAllowedCountries && inboundAllowedCountries.length > 0
            ? inboundAllowedCountries
            : null;
        phoneNumber.outboundAllowedCountries =
          outboundAllowedCountries && outboundAllowedCountries.length > 0
            ? outboundAllowedCountries
            : null;
        await phoneNumber.save();
      }

      // 5. Perform assignment based on provider
      const assignmentResult = await this.performProviderAssignment(
        phoneNumber,
        inboundAgent,
        outboundAgent,
        aiCredentials
      );

      // 6. Update database - store separate inbound/outbound agents
      // Phone number is considered assigned if at least one agent is assigned
      const primaryAgent = inboundAgent || outboundAgent;
      await this.updatePhoneNumberAssignment(phoneNumber, {
        isAssigned: !!primaryAgent, // Assigned if at least one agent is set
        assignedTo: primaryAgent ? { agentId: primaryAgent._id, userId } : { agentId: null, userId },
        // Store separate inbound/outbound agent IDs (for Retell)
        inboundAgentId: inboundAgent ? inboundAgent._id : null,
        outboundAgentId: outboundAgent ? outboundAgent._id : null,
        assignedAt: new Date(),
        assignedBy: userId,
        unassignedAt: null,
        unassignedReason: null,
      });

      return {
        success: true,
        data: assignmentResult,
        message: `Phone number successfully assigned to agent(s)`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: error.code || "ASSIGNMENT_FAILED",
      };
    }
  }

  /**
   * Unassign a phone number from an agent
   * @param {string} phoneNumberSid - Phone number SID
   * @param {string} userId - User ID performing the unassignment
   * @returns {Promise<Object>} Unassignment result
   */
  static async unassignFromAgent(phoneNumberSid, userId) {
    try {
      // 1. Validate inputs
      const phoneNumber = await this.validatePhoneNumberOwnership(
        phoneNumberSid,
        userId
      );

      // 2. Validate assignment state
      await this.validateAssignmentState(phoneNumber, "unassign");

      // 3. Get AI provider credentials
      const aiCredentials = await CredentialService.getAIProviderCredentials(
        userId
      );

      // 4. Perform unassignment based on provider
      const unassignmentResult = await this.performProviderUnassignment(
        phoneNumber,
        aiCredentials
      );

      // 5. Update database
      await this.updatePhoneNumberAssignment(phoneNumber, {
        isAssigned: false,
        assignedTo: { agentId: null, userId: null },
        // Clear separate inbound/outbound agent IDs
        inboundAgentId: null,
        outboundAgentId: null,
        unassignedAt: new Date(),
        unassignedReason: "manual",
        // Preserve previous assignment for potential future reassignment
        previouslyAssignedTo: {
          agentId: phoneNumber.assignedTo?.agentId || null,
          userId: phoneNumber.assignedTo?.userId || null,
        },
      });

      return {
        success: true,
        data: unassignmentResult,
        message: `Phone number successfully unassigned from agent`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: error.code || "UNASSIGNMENT_FAILED",
      };
    }
  }

  /**
   * Reassign a phone number to a specific agent
   * @param {string} phoneNumberId - Phone number ID (Vapi phone number ID)
   * @param {string} agentId - Agent ID
   * @param {string} userId - User ID performing the reassignment
   * @returns {Promise<Object>} Reassignment result
   */
  static async reassignToAgent(phoneNumberId, agentId, userId) {
    try {
      // 1. Find phone number by Vapi phone number ID
      const phoneNumber = await PhoneNumber.findOne({
        vapiPhoneNumberId: phoneNumberId,
        purchasedBy: userId,
        unassignedReason: "usage_limit_exceeded",
      }).populate("previouslyAssignedTo.agentId", "agentId name");

      if (!phoneNumber) {
        throw new Error(
          "Phone number not found or not eligible for reassignment"
        );
      }

      if (phoneNumber.isAssigned) {
        throw new Error("Phone number is already assigned");
      }

      // 2. Validate agent access
      const agent = await this.validateAgentAccess(agentId, userId);

      // 3. Get AI provider credentials
      const aiCredentials = await CredentialService.getAIProviderCredentials(
        userId
      );

      // 4. Perform reassignment based on provider (use same agent for both inbound and outbound)
      const reassignmentResult = await this.performProviderAssignment(
        phoneNumber,
        agent,
        agent,
        aiCredentials
      );

      // 5. Update database
      await this.updatePhoneNumberAssignment(phoneNumber, {
        isAssigned: true,
        assignedTo: { agentId: agent._id, userId },
        assignedAt: new Date(),
        assignedBy: userId,
        unassignedAt: null,
        unassignedReason: null,
        previouslyAssignedTo: null,
      });

      return {
        success: true,
        data: reassignmentResult,
        message: `Phone number successfully reassigned to agent`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: error.code || "REASSIGNMENT_FAILED",
      };
    }
  }

  /**
   * Reassign a phone number to its previous agent
   * @param {string} phoneNumberId - Phone number ID (Vapi phone number ID)
   * @param {string} userId - User ID performing the reassignment
   * @returns {Promise<Object>} Reassignment result
   */
  static async reassignToPreviousAgent(phoneNumberId, userId) {
    try {
      // 1. Find phone number by Vapi phone number ID
      const phoneNumber = await PhoneNumber.findOne({
        vapiPhoneNumberId: phoneNumberId,
        purchasedBy: userId,
        // Remove unassignedReason filter to allow all types of reassignment
        // (usage_limit_exceeded, subscription_cancelled, manual, etc.)
      }).populate("previouslyAssignedTo.agentId", "agentId name");

      if (!phoneNumber) {
        throw new Error(
          "Phone number not found or not eligible for reassignment"
        );
      }

      if (phoneNumber.isAssigned) {
        throw new Error("Phone number is already assigned");
      }

      if (!phoneNumber.previouslyAssignedTo?.agentId) {
        throw new Error("No previous agent found for reassignment");
      }

      // 2. Use the previous agent
      const agent = phoneNumber.previouslyAssignedTo.agentId;

      // 3. Get AI provider credentials
      const aiCredentials = await CredentialService.getAIProviderCredentials(
        userId
      );

      // 4. Perform reassignment based on provider (use same agent for both inbound and outbound)
      const reassignmentResult = await this.performProviderAssignment(
        phoneNumber,
        agent,
        agent,
        aiCredentials
      );

      // 5. Update database
      await this.updatePhoneNumberAssignment(phoneNumber, {
        isAssigned: true,
        assignedTo: { agentId: agent._id, userId },
        assignedAt: new Date(),
        assignedBy: userId,
        unassignedAt: null,
        unassignedReason: null,
        previouslyAssignedTo: null,
      });

      return {
        success: true,
        data: reassignmentResult,
        message: `Phone number successfully reassigned to previous ${aiCredentials.provider} agent`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: error.code || "REASSIGNMENT_FAILED",
      };
    }
  }

  /**
   * Unassign all phone numbers for an assistant
   * @param {string} assistantId - Assistant ID
   * @param {Array<string>} phoneNumberIds - Array of phone number IDs
   * @param {string} userId - User ID performing the operation
   * @returns {Promise<Object>} Bulk unassignment result
   */
  static async unassignAllForAssistant(assistantId, phoneNumberIds, userId) {
    try {
      const results = [];
      const errors = [];

      for (const phoneNumberId of phoneNumberIds) {
        try {
          const result = await this.unassignFromAgent(phoneNumberId, userId);
          if (result.success) {
            results.push({
              phoneNumberId,
              success: true,
              message: result.message,
            });
          } else {
            errors.push({
              phoneNumberId,
              success: false,
              error: result.error,
            });
          }
        } catch (error) {
          errors.push({
            phoneNumberId,
            success: false,
            error: error.message,
          });
        }
      }

      return {
        success: true,
        unassignedCount: results.length,
        errorCount: errors.length,
        results,
        errors,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: "BULK_UNASSIGNMENT_FAILED",
      };
    }
  }

  /**
   * Reassign all phone numbers for an assistant
   * @param {string} assistantId - Assistant ID
   * @param {Array<string>} phoneNumberIds - Array of phone number IDs
   * @param {string} userId - User ID performing the operation
   * @returns {Promise<Object>} Bulk reassignment result
   */
  static async reassignAllForAssistant(assistantId, phoneNumberIds, userId) {
    try {
      const results = [];
      const errors = [];

      for (const phoneNumberId of phoneNumberIds) {
        try {
          const result = await this.reassignToAgent(
            phoneNumberId,
            assistantId,
            userId
          );
          if (result.success) {
            results.push({
              phoneNumberId,
              success: true,
              message: result.message,
            });
          } else {
            errors.push({
              phoneNumberId,
              success: false,
              error: result.error,
            });
          }
        } catch (error) {
          errors.push({
            phoneNumberId,
            success: false,
            error: error.message,
          });
        }
      }

      return {
        success: true,
        reassignedCount: results.length,
        errorCount: errors.length,
        results,
        errors,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: "BULK_REASSIGNMENT_FAILED",
      };
    }
  }

  /**
   * Unified method to reassign all phone numbers for a client
   * Can be used for new subscriptions, plan changes, or manual reassignment
   * @param {string} clientId - Client ID
   * @param {string} reason - Reason for reassignment (e.g., "new_subscription", "plan_change", "manual")
   * @param {string} userId - User ID to get credentials from (defaults to clientId)
   * @returns {Promise<Object>} Bulk reassignment result
   */
  static async reassignAllPhoneNumbers(
    clientId,
    reason = "new_subscription",
    userId = null
  ) {
    try {
      console.log(
        `Reassigning all phone numbers for client ${clientId} due to: ${reason}`
      );

      // Find all phone numbers owned by this client that have previous assignment history
      // Only reassign numbers that were unassigned due to system reasons (not manual)
      const phoneNumbers = await PhoneNumber.find({
        purchasedBy: clientId,
        isAssigned: false,
        "previouslyAssignedTo.agentId": { $exists: true, $ne: null },
        unassignedReason: {
          $in: ["usage_limit_exceeded", "subscription_cancelled"],
        }, // Only system unassignments
      }).select(
        "vapiPhoneNumberId retellPhoneNumberId phoneNumber assignedTo previouslyAssignedTo _id"
      );

      if (phoneNumbers.length === 0) {
        console.log(
          `No phone numbers with previous assignments found for client ${clientId}`
        );
        return {
          success: true,
          totalPhoneNumbers: 0,
          successfulReassignments: 0,
          failedReassignments: 0,
          message: "No phone numbers to reassign",
        };
      }

      console.log(
        `Found ${phoneNumbers.length} phone numbers to reassign for client ${clientId}:`,
        phoneNumbers.map((pn) => ({
          number: pn.phoneNumber,
          previouslyAssignedTo: pn.previouslyAssignedTo,
        }))
      );

      // Determine which user to get credentials from
      let credentialUserId = userId || clientId;

      // For new subscriptions, get agency credentials
      if (reason === "new_subscription" && !userId) {
        const client = await User.findById(clientId);
        if (client && client.agencyId) {
          credentialUserId = client.agencyId;
        }
      }

      // Get AI provider credentials
      const aiCredentials = await CredentialService.getAIProviderCredentials(
        credentialUserId
      );

      if (!aiCredentials || !aiCredentials.apiKey) {
        return {
          success: false,
          error: "No AI credentials found",
          totalPhoneNumbers: phoneNumbers.length,
          successfulReassignments: 0,
          failedReassignments: phoneNumbers.length,
        };
      }

      // Support both VAPI and Retell providers
      if (
        aiCredentials.provider !== "vapi" &&
        aiCredentials.provider !== "retell"
      ) {
        console.log(
          `Provider ${aiCredentials.provider} not supported for reassignment`
        );
        return {
          success: false,
          error:
            "Only VAPI and Retell providers are supported for phone number reassignment",
          totalPhoneNumbers: phoneNumbers.length,
          successfulReassignments: 0,
          failedReassignments: phoneNumbers.length,
        };
      }

      // Helper function for delay
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      // Helper function for retry logic
      const retryOperation = async (
        operation,
        maxRetries = 3,
        delayMs = 1000
      ) => {
        let lastError;
        for (let i = 0; i < maxRetries; i++) {
          try {
            return await operation();
          } catch (error) {
            lastError = error;
            if (i < maxRetries - 1) {
              await wait(delayMs * Math.pow(2, i)); // Exponential backoff
            }
          }
        }
        throw lastError;
      };

      const results = [];
      const errors = [];
      const BATCH_SIZE = 5;

      // Reassign each phone number in batches
      for (let i = 0; i < phoneNumbers.length; i += BATCH_SIZE) {
        const batch = phoneNumbers.slice(i, i + BATCH_SIZE);

        await Promise.all(
          batch.map(async (phoneNumber) => {
            try {
              const previousAgentMongoId =
                phoneNumber.previouslyAssignedTo?.agentId;
              if (!previousAgentMongoId) {
                errors.push({
                  phoneNumberId:
                    aiCredentials.provider === "vapi"
                      ? phoneNumber.vapiPhoneNumberId
                      : phoneNumber.retellPhoneNumberId,
                  phoneNumber: phoneNumber.phoneNumber,
                  provider: aiCredentials.provider,
                  success: false,
                  error: "No previous agent found for reassignment",
                });
                return;
              }

              // Get the actual agent to find the AI provider's agent ID
              const agent = await Agent.findById(previousAgentMongoId);
              if (!agent) {
                errors.push({
                  phoneNumberId:
                    aiCredentials.provider === "vapi"
                      ? phoneNumber.vapiPhoneNumberId
                      : phoneNumber.retellPhoneNumberId,
                  phoneNumber: phoneNumber.phoneNumber,
                  provider: aiCredentials.provider,
                  success: false,
                  error: "Previous agent not found",
                });
                return;
              }

              const previousAgentId = agent.agentId; // This is the AI provider's agent ID

              let result;

              const reassignOp = async () => {
                if (aiCredentials.provider === "vapi") {
                  // VAPI reassignment
                  const vapiAdapter = new VapiPhoneNumberAdapter(
                    aiCredentials.apiKey
                  );
                  return await vapiAdapter.assignAssistantToPhoneNumber(
                    phoneNumber.vapiPhoneNumberId,
                    { assistantId: previousAgentId }
                  );
                } else if (aiCredentials.provider === "retell") {
                  // Retell reassignment
                  const RetellPhoneNumberAdapter = require("./retell/retellPhoneNumberAdapter");
                  const retellAdapter = new RetellPhoneNumberAdapter(
                    aiCredentials.apiKey
                  );
                  return await retellAdapter.assignAgentToPhoneNumber(
                    phoneNumber.phoneNumber,
                    {
                      inbound_agent_id: previousAgentId,
                      outbound_agent_id: previousAgentId,
                    }
                  );
                }
              };

              // Execute with retry
              result = await retryOperation(reassignOp);

              if (result.success) {
                // Update database to reflect reassignment
                await PhoneNumber.findByIdAndUpdate(phoneNumber._id, {
                  isAssigned: true,
                  assignedTo: {
                    agentId: previousAgentMongoId, // Use MongoDB ObjectId
                    userId:
                      phoneNumber.previouslyAssignedTo?.userId || clientId,
                  },
                  assignedAt: new Date(),
                  assignedBy: clientId,
                  unassignedAt: null,
                  unassignedReason: null,
                  // Clear the previous assignment history since it's now reassigned
                  previouslyAssignedTo: null,
                });

                results.push({
                  phoneNumberId:
                    aiCredentials.provider === "vapi"
                      ? phoneNumber.vapiPhoneNumberId
                      : phoneNumber.retellPhoneNumberId,
                  phoneNumber: phoneNumber.phoneNumber,
                  provider: aiCredentials.provider,
                  success: true,
                  message: "Phone number reassigned successfully",
                });
              } else {
                errors.push({
                  phoneNumberId:
                    aiCredentials.provider === "vapi"
                      ? phoneNumber.vapiPhoneNumberId
                      : phoneNumber.retellPhoneNumberId,
                  phoneNumber: phoneNumber.phoneNumber,
                  provider: aiCredentials.provider,
                  success: false,
                  error: result.error,
                });
              }
            } catch (error) {
              errors.push({
                phoneNumberId:
                  aiCredentials.provider === "vapi"
                    ? phoneNumber.vapiPhoneNumberId
                    : phoneNumber.retellPhoneNumberId,
                phoneNumber: phoneNumber.phoneNumber,
                provider: aiCredentials.provider,
                success: false,
                error: error.message || "Unknown error occurred",
              });
            }
          })
        );
      } // End batch loop

      const successCount = results.length;
      const errorCount = errors.length;

      console.log(
        `Phone number reassignment completed for client ${clientId}: ${successCount} successful, ${errorCount} failed`
      );

      return {
        success: true,
        totalPhoneNumbers: phoneNumbers.length,
        successfulReassignments: successCount,
        failedReassignments: errorCount,
        results,
        errors: errors.length > 0 ? errors : undefined,
        message: `Reassigned ${successCount} out of ${phoneNumbers.length} phone numbers for client due to: ${reason}`,
      };
    } catch (error) {
      console.error(
        `Error reassigning phone numbers for client ${clientId}:`,
        error
      );
      return {
        success: false,
        error: error.message || "Unknown error occurred",
        totalPhoneNumbers: 0,
        successfulReassignments: 0,
        failedReassignments: 0,
      };
    }
  }

  /**
   * Reassign all phone numbers to their previous agents
   * @param {Array<string>} phoneNumberIds - Array of phone number IDs
   * @param {string} userId - User ID performing the operation
   * @returns {Promise<Object>} Bulk reassignment result
   */
  static async reassignAllToPreviousAgents(phoneNumberIds, userId) {
    try {
      const results = [];
      const errors = [];

      for (const phoneNumberId of phoneNumberIds) {
        try {
          const result = await this.reassignToPreviousAgent(
            phoneNumberId,
            userId
          );
          if (result.success) {
            results.push({
              phoneNumberId,
              success: true,
              message: result.message,
            });
          } else {
            errors.push({
              phoneNumberId,
              success: false,
              error: result.error,
            });
          }
        } catch (error) {
          errors.push({
            phoneNumberId,
            success: false,
            error: error.message,
          });
        }
      }

      return {
        success: true,
        reassignedCount: results.length,
        errorCount: errors.length,
        results,
        errors,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: "BULK_REASSIGNMENT_FAILED",
      };
    }
  }

  /**
   * Unified method to unassign all phone numbers for a client
   * Can be used for cancellation, usage limits, or any other reason
   * @param {string} clientId - Client ID
   * @param {string} reason - Reason for unassignment (e.g., "subscription_cancelled", "usage_limit_exceeded")
   * @param {string} userId - User ID to get credentials from (defaults to clientId)
   * @returns {Promise<Object>} Bulk unassignment result
   */
  static async unassignAllPhoneNumbers(
    clientId,
    reason = "subscription_cancelled",
    userId = null
  ) {
    try {
      console.log(
        `Unassigning all phone numbers for client ${clientId} due to: ${reason}`
      );

      // Find all phone numbers owned by this client that are currently assigned
      const phoneNumbers = await PhoneNumber.find({
        purchasedBy: clientId,
        isAssigned: true,
      }).select(
        "vapiPhoneNumberId retellPhoneNumberId phoneNumber assignedTo _id"
      );

      if (phoneNumbers.length === 0) {
        console.log(`No assigned phone numbers found for client ${clientId}`);
        return {
          success: true,
          totalPhoneNumbers: 0,
          successfulUnassignments: 0,
          failedUnassignments: 0,
          message: "No phone numbers to unassign",
        };
      }

      console.log(
        `Found ${phoneNumbers.length} phone numbers to unassign for client ${clientId}:`,
        phoneNumbers.map((pn) => ({
          number: pn.phoneNumber,
          assignedTo: pn.assignedTo,
        }))
      );

      // Determine which user to get credentials from
      let credentialUserId = userId || clientId;

      // For cancellation scenarios, get agency credentials
      if (reason === "subscription_cancelled" && !userId) {
        const client = await User.findById(clientId);
        if (client && client.agencyId) {
          credentialUserId = client.agencyId;
        }
      }

      // Get AI provider credentials
      const CredentialService = require("../services/credentialService");
      const aiCredentials = await CredentialService.getAIProviderCredentials(
        credentialUserId
      );

      if (!aiCredentials || !aiCredentials.apiKey) {
        return {
          success: false,
          error: "No AI credentials found",
          totalPhoneNumbers: phoneNumbers.length,
          successfulUnassignments: 0,
          failedUnassignments: phoneNumbers.length,
        };
      }

      // Support both VAPI and Retell providers
      if (
        aiCredentials.provider !== "vapi" &&
        aiCredentials.provider !== "retell"
      ) {
        console.log(
          `Provider ${aiCredentials.provider} not supported for unassignment`
        );
        return {
          success: false,
          error:
            "Only VAPI and Retell providers are supported for phone number unassignment",
          totalPhoneNumbers: phoneNumbers.length,
          successfulUnassignments: 0,
          failedUnassignments: phoneNumbers.length,
        };
      }

      // Helper function for delay
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      // Helper function for retry logic
      const retryOperation = async (operation, maxRetries = 3, delayMs = 1000) => {
        let lastError;
        for (let i = 0; i < maxRetries; i++) {
          try {
            return await operation();
          } catch (error) {
            lastError = error;
            // Don't retry on certain errors if we knew them (e.g. auth failure)
            // But for now, retry on all to be safe against transient network issues
            if (i < maxRetries - 1) {
              await wait(delayMs * Math.pow(2, i)); // Exponential backoff
            }
          }
        }
        throw lastError;
      };

      // Process unassignments in batches to avoid rate limits while being faster than serial
      const BATCH_SIZE = 5;
      const results = [];
      const errors = [];

      for (let i = 0; i < phoneNumbers.length; i += BATCH_SIZE) {
        const batch = phoneNumbers.slice(i, i + BATCH_SIZE);
        
        // Process batch in parallel
        await Promise.all(
          batch.map(async (phoneNumber) => {
            try {
              let result;
              
              const unassignOp = async () => {
                if (aiCredentials.provider === "vapi") {
                  // VAPI unassignment
                  const vapiAdapter = new VapiPhoneNumberAdapter(
                    aiCredentials.apiKey
                  );
                  return await vapiAdapter.unassignAssistantFromPhoneNumber(
                    phoneNumber.vapiPhoneNumberId
                  );
                } else if (aiCredentials.provider === "retell") {
                  // Retell unassignment
                  const RetellPhoneNumberAdapter = require("./retell/retellPhoneNumberAdapter");
                  const retellAdapter = new RetellPhoneNumberAdapter(
                    aiCredentials.apiKey
                  );
                  return await retellAdapter.unassignAgentFromPhoneNumber(
                    phoneNumber.phoneNumber,
                    {
                      unassignInbound: true,
                      unassignOutbound: true,
                    }
                  );
                }
              };

              // Execute with retry
              result = await retryOperation(unassignOp);

              if (result.success) {
                // Update database to reflect unassignment
                await PhoneNumber.findByIdAndUpdate(phoneNumber._id, {
                  isAssigned: false,
                  assignedTo: null,
                  unassignedAt: new Date(),
                  unassignedReason: reason,
                  // Preserve assignment history for future reassignment
                  previouslyAssignedTo: {
                    agentId: phoneNumber.assignedTo?.agentId || null,
                    userId: phoneNumber.assignedTo?.userId || null,
                  },
                });

                results.push({
                  phoneNumberId:
                    aiCredentials.provider === "vapi"
                      ? phoneNumber.vapiPhoneNumberId
                      : phoneNumber.retellPhoneNumberId,
                  phoneNumber: phoneNumber.phoneNumber,
                  provider: aiCredentials.provider,
                  success: true,
                  message: "Phone number unassigned successfully",
                });
              } else {
                errors.push({
                  phoneNumberId:
                    aiCredentials.provider === "vapi"
                      ? phoneNumber.vapiPhoneNumberId
                      : phoneNumber.retellPhoneNumberId,
                  phoneNumber: phoneNumber.phoneNumber,
                  provider: aiCredentials.provider,
                  success: false,
                  error: result.error,
                });
              }
            } catch (error) {
              errors.push({
                phoneNumberId:
                  aiCredentials.provider === "vapi"
                    ? phoneNumber.vapiPhoneNumberId
                    : phoneNumber.retellPhoneNumberId,
                phoneNumber: phoneNumber.phoneNumber,
                provider: aiCredentials.provider,
                success: false,
                error: error.message || "Unknown error occurred",
              });
            }
          })
        );
      } // End batch loop

      const successCount = results.length;
      const errorCount = errors.length;

      console.log(
        `Phone number unassignment completed for client ${clientId}: ${successCount} successful, ${errorCount} failed`
      );

      return {
        success: true,
        totalPhoneNumbers: phoneNumbers.length,
        successfulUnassignments: successCount,
        failedUnassignments: errorCount,
        results,
        errors: errors.length > 0 ? errors : undefined,
        message: `Unassigned ${successCount} out of ${phoneNumbers.length} phone numbers for client due to: ${reason}`,
      };
    } catch (error) {
      console.error(
        `Error unassigning phone numbers for client ${clientId}:`,
        error
      );
      return {
        success: false,
        error: error.message || "Unknown error occurred",
        totalPhoneNumbers: 0,
        successfulUnassignments: 0,
        failedUnassignments: 0,
      };
    }
  }

  /**
   * Unassign all phone numbers for a client (for cancellation scenarios)
   * @param {string} clientId - Client ID
   * @param {string} reason - Reason for unassignment
   * @returns {Promise<Object>} Bulk unassignment result
   */
  static async unassignAllForClient(
    clientId,
    reason = "subscription_cancelled"
  ) {
    // Use the unified method
    return await this.unassignAllPhoneNumbers(clientId, reason);
  }

  /**
   * Update phone number settings (agents, country restrictions, etc.)
   * @param {string} phoneNumberSid - Phone number SID
   * @param {string} userId - User ID
   * @param {Object} updateData - Update data
   * @param {string|null} [updateData.inboundAgentId] - Inbound agent ID (null to disable)
   * @param {string|null} [updateData.outboundAgentId] - Outbound agent ID (null to disable)
   * @param {string[]|null} [updateData.inboundAllowedCountries] - Inbound allowed countries
   * @param {string[]|null} [updateData.outboundAllowedCountries] - Outbound allowed countries
   * @returns {Promise<Object>} Update result
   */
  static async updatePhoneNumber(phoneNumberSid, userId, updateData) {
    const UsageService = require("./usageService");
    try {
      // 1. Validate phone number ownership
      const phoneNumber = await this.validatePhoneNumberOwnership(
        phoneNumberSid,
        userId
      );

      // 2. Get AI provider credentials
      const aiCredentials = await CredentialService.getAIProviderCredentials(
        userId
      );

      // 3. Handle agent updates
      // For PATCH, we only update fields that are explicitly provided
      // If a field is not provided, we preserve the existing value
      let inboundAgent = null;
      let outboundAgent = null;

      // For Retell, we need to fetch current state to preserve existing assignments
      // For now, we'll use the DB value as fallback, but ideally we'd fetch from Retell
      let currentInboundAgentId = null;
      let currentOutboundAgentId = null;
      
      if (aiCredentials.provider === "retell" && phoneNumber.retellPhoneNumberId) {
        // Try to fetch current state from Retell (if adapter supports it)
        // For now, use DB value as fallback
        if (phoneNumber.assignedTo?.agentId) {
          // DB only stores one agent, so we'll use it for both as fallback
          currentInboundAgentId = phoneNumber.assignedTo.agentId.toString();
          currentOutboundAgentId = phoneNumber.assignedTo.agentId.toString();
        }
      } else if (phoneNumber.assignedTo?.agentId) {
        currentInboundAgentId = phoneNumber.assignedTo.agentId.toString();
        currentOutboundAgentId = phoneNumber.assignedTo.agentId.toString();
      }

      if (updateData.inboundAgentId !== undefined) {
        if (updateData.inboundAgentId === null) {
          // Explicitly set to null to disable inbound
          inboundAgent = null;
        } else {
          inboundAgent = await this.validateAgentAccess(
            updateData.inboundAgentId,
            userId
          );
        }
      } else {
        // If not provided, preserve existing assignment
        if (currentInboundAgentId) {
          inboundAgent = await Agent.findById(currentInboundAgentId);
        }
      }

      if (updateData.outboundAgentId !== undefined) {
        if (updateData.outboundAgentId === null) {
          // Explicitly set to null to disable outbound
          outboundAgent = null;
        } else {
          outboundAgent = await this.validateAgentAccess(
            updateData.outboundAgentId,
            userId
          );
        }
      } else {
        // If not provided, preserve existing assignment
        if (currentOutboundAgentId) {
          outboundAgent = await Agent.findById(currentOutboundAgentId);
        }
      }

      // 4. Update country restrictions in database (only for Retell)
      if (aiCredentials.provider === "retell") {
        if (updateData.inboundAllowedCountries !== undefined) {
          // Convert empty array to null (null means all countries allowed)
          phoneNumber.inboundAllowedCountries =
            updateData.inboundAllowedCountries &&
            Array.isArray(updateData.inboundAllowedCountries) &&
            updateData.inboundAllowedCountries.length > 0
              ? updateData.inboundAllowedCountries
              : null;
        }
        if (updateData.outboundAllowedCountries !== undefined) {
          // Convert empty array to null (null means all countries allowed)
          phoneNumber.outboundAllowedCountries =
            updateData.outboundAllowedCountries &&
            Array.isArray(updateData.outboundAllowedCountries) &&
            updateData.outboundAllowedCountries.length > 0
              ? updateData.outboundAllowedCountries
              : null;
        }
        await phoneNumber.save();
      }

      // 4.5. Check usage limits before allowing assignment (only if assigning agents, not unassigning)
      // Only check if we're assigning an agent (not unassigning)
      const isAssigningAgent = (updateData.inboundAgentId !== undefined && updateData.inboundAgentId !== null) ||
                               (updateData.outboundAgentId !== undefined && updateData.outboundAgentId !== null);
      
      if (isAssigningAgent) {
        const phoneNumberOwner = await User.findById(phoneNumber.purchasedBy);
        if (phoneNumberOwner && phoneNumberOwner.role === "client") {
          // Get the agent ID to check limits (use inbound agent for VAPI, or either for Retell)
          const agentIdForLimitCheck = inboundAgent?.agentId || outboundAgent?.agentId || null;
          const limitCheck = await UsageService.checkUsageLimits(
            phoneNumber.purchasedBy.toString(),
            agentIdForLimitCheck
          );
          
          if (limitCheck.isExceeded) {
            throw new Error(
              `Cannot assign phone number: Monthly usage limit exceeded and no credits available. ` +
              `Please purchase credits to continue using phone numbers. ` +
              `(Used: ${limitCheck.usage.total.used}/${limitCheck.usage.total.limit} minutes, Credits: ${limitCheck.creditBalance})`
            );
          }
        }
      }

      // 5. Update provider-specific settings (Retell or VAPI)
      let updateResult = null;
      if (aiCredentials.provider === "retell") {
        updateResult = await this.updateRetellPhoneNumber(
          phoneNumber,
          inboundAgent,
          outboundAgent,
          aiCredentials.apiKey,
          updateData
        );
      } else if (aiCredentials.provider === "vapi") {
        // VAPI only supports single assistant
        if (inboundAgent) {
          updateResult = await this.assignToVapiAssistant(
            phoneNumber,
            inboundAgent,
            aiCredentials.apiKey
          );
        }
      }

      // 6. Update database assignment status
      const primaryAgent = inboundAgent || outboundAgent;
      await this.updatePhoneNumberAssignment(phoneNumber, {
        isAssigned: !!primaryAgent,
        assignedTo: primaryAgent
          ? { agentId: primaryAgent._id, userId }
          : { agentId: null, userId },
        // Store separate inbound/outbound agent IDs (for Retell)
        inboundAgentId: inboundAgent ? inboundAgent._id : null,
        outboundAgentId: outboundAgent ? outboundAgent._id : null,
        assignedAt: primaryAgent ? phoneNumber.assignedAt || new Date() : null,
        assignedBy: primaryAgent ? userId : null,
        unassignedAt: primaryAgent ? null : new Date(),
        unassignedReason: primaryAgent ? null : "manual",
      });

      return {
        success: true,
        data: updateResult || {
          provider: aiCredentials.provider,
          phoneNumber: phoneNumber.phoneNumber,
          updated: true,
        },
        message: `Phone number settings updated successfully`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: error.code || "UPDATE_FAILED",
      };
    }
  }

  /**
   * Update Retell phone number settings
   * @param {Object} phoneNumber - Phone number object
   * @param {Object|null} inboundAgent - Inbound agent object (null to disable, undefined to preserve)
   * @param {Object|null} outboundAgent - Outbound agent object (null to disable, undefined to preserve)
   * @param {string} apiKey - Retell API key
   * @param {Object} updateData - Original update data to know which fields to update
   * @returns {Promise<Object>} Update result
   */
  static async updateRetellPhoneNumber(
    phoneNumber,
    inboundAgent,
    outboundAgent,
    apiKey,
    updateData = {}
  ) {
    const retellAdapter = new RetellPhoneNumberAdapter(apiKey);

    // Prepare update payload - only include fields that are being updated
    const updatePayload = {};

    // Only update agent IDs if they were explicitly provided in updateData
    if (updateData.inboundAgentId !== undefined) {
      updatePayload.inbound_agent_id = inboundAgent ? inboundAgent.agentId : null;
      // Set agent version if agent exists
      if (inboundAgent) {
        updatePayload.inbound_agent_version = null; // Use latest version
      }
    }

    if (updateData.outboundAgentId !== undefined) {
      updatePayload.outbound_agent_id = outboundAgent ? outboundAgent.agentId : null;
      // Set agent version if agent exists
      if (outboundAgent) {
        updatePayload.outbound_agent_version = null; // Use latest version
      }
    }

    // Create nickname based on which agents are assigned (always update nickname)
    let nickname = "";
    const finalInboundAgent = inboundAgent !== undefined ? inboundAgent : null;
    const finalOutboundAgent = outboundAgent !== undefined ? outboundAgent : null;
    
    if (finalInboundAgent && finalOutboundAgent) {
      if (finalInboundAgent.agentId === finalOutboundAgent.agentId) {
        nickname = `Agent ${finalInboundAgent.agentId} - ${phoneNumber.phoneNumber}`;
      } else {
        nickname = `Inbound: ${finalInboundAgent.agentId}, Outbound: ${finalOutboundAgent.agentId} - ${phoneNumber.phoneNumber}`;
      }
    } else if (finalInboundAgent) {
      nickname = `Inbound: ${finalInboundAgent.agentId} - ${phoneNumber.phoneNumber}`;
    } else if (finalOutboundAgent) {
      nickname = `Outbound: ${finalOutboundAgent.agentId} - ${phoneNumber.phoneNumber}`;
    } else {
      nickname = `Phone ${phoneNumber.phoneNumber}`;
    }
    updatePayload.nickname = nickname;

    // Add country restrictions - ALWAYS include them if they were explicitly provided in updateData
    // Retell API expects: allowed_inbound_country_list and allowed_outbound_country_list
    // This ensures country restrictions are always sent to Retell when updated
    // The phoneNumber object has already been updated with the new values before this method is called
    if (updateData.inboundAllowedCountries !== undefined) {
      // Use the value from phoneNumber (already saved with the updated values)
      // Convert empty array to null (Retell expects null for "all countries")
      const inboundCountries = phoneNumber.inboundAllowedCountries;
      if (
        inboundCountries &&
        Array.isArray(inboundCountries) &&
        inboundCountries.length > 0
      ) {
        updatePayload.allowed_inbound_country_list = inboundCountries;
        console.log(`[Retell Update] Setting allowed_inbound_country_list:`, inboundCountries);
      } else {
        // Explicitly set to null to allow all countries (clears any existing restrictions)
        updatePayload.allowed_inbound_country_list = null;
        console.log(`[Retell Update] Setting allowed_inbound_country_list to null (all countries allowed)`);
      }
    }

    if (updateData.outboundAllowedCountries !== undefined) {
      // Use the value from phoneNumber (already saved with the updated values)
      // Convert empty array to null (Retell expects null for "all countries")
      const outboundCountries = phoneNumber.outboundAllowedCountries;
      if (
        outboundCountries &&
        Array.isArray(outboundCountries) &&
        outboundCountries.length > 0
      ) {
        updatePayload.allowed_outbound_country_list = outboundCountries;
        console.log(`[Retell Update] Setting allowed_outbound_country_list:`, outboundCountries);
      } else {
        // Explicitly set to null to allow all countries (clears any existing restrictions)
        updatePayload.allowed_outbound_country_list = null;
        console.log(`[Retell Update] Setting allowed_outbound_country_list to null (all countries allowed)`);
      }
    }
    
    console.log(`[Retell Update] Final updatePayload:`, JSON.stringify(updatePayload, null, 2));

    const result = await retellAdapter.assignAgentToPhoneNumber(
      phoneNumber.phoneNumber,
      updatePayload
    );

    if (!result.success) {
      throw new Error(`Retell update failed: ${result.error}`);
    }

    return {
      provider: "retell",
      phoneNumber: phoneNumber.phoneNumber,
      agentAssignment: {
        inbound_agent_id: finalInboundAgent ? finalInboundAgent.agentId : null,
        outbound_agent_id: finalOutboundAgent ? finalOutboundAgent.agentId : null,
        inbound_agent_version: finalInboundAgent ? null : null,
        outbound_agent_version: finalOutboundAgent ? null : null,
        assigned: !!(finalInboundAgent || finalOutboundAgent),
      },
    };
  }
}

module.exports = PhoneNumberService;
