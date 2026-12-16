const Retell = require("retell-sdk");

class RetellPhoneNumberAdapter {
  /**
   * @param {string} apiKey - Retell API key
   */
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.client = new Retell({
      apiKey: apiKey,
    });
  }

  /**
   * Import a phone number from custom telephony & bind agents
   * @param {Object} data - Phone number import data
   * @param {string} data.phone_number - The number in E.164 format (+14157774444)
   * @param {string} data.termination_uri - The termination uri for SIP trunk (someuri.pstn.twilio.com)
   * @param {string} [data.sip_trunk_auth_username] - Username for SIP trunk authentication
   * @param {string} [data.sip_trunk_auth_password] - Password for SIP trunk authentication
   * @param {string|null} [data.inbound_agent_id] - Agent ID for inbound calls
   * @param {string} [data.outbound_agent_id] - Agent ID for outbound calls
   * @param {number|null} [data.inbound_agent_version] - Version of inbound agent
   * @param {number|null} [data.outbound_agent_version] - Version of outbound agent
   * @param {string} [data.nickname] - Nickname for the number
   * @param {string|null} [data.inbound_webhook_url] - Webhook URL for inbound calls
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async importPhoneNumber(data) {
    try {
      // Validate required fields
      if (!data.phone_number || !data.termination_uri) {
        return {
          success: false,
          error: "phone_number and termination_uri are required",
        };
      }

      // Validate phone number format (E.164)
      const phoneRegex = /^\+[1-9]\d{1,14}$/;
      if (!phoneRegex.test(data.phone_number)) {
        return {
          success: false,
          error: "phone_number must be in E.164 format (e.g., +14157774444)",
        };
      }

      // Prepare the request payload
      const payload = {
        phone_number: data.phone_number,
        termination_uri: data.termination_uri,
      };

      // Add optional fields if provided
      if (data.sip_trunk_auth_username) {
        payload.sip_trunk_auth_username = data.sip_trunk_auth_username;
      }
      if (data.sip_trunk_auth_password) {
        payload.sip_trunk_auth_password = data.sip_trunk_auth_password;
      }
      if (data.inbound_agent_id !== undefined) {
        payload.inbound_agent_id = data.inbound_agent_id;
      }
      if (data.outbound_agent_id) {
        payload.outbound_agent_id = data.outbound_agent_id;
      }
      if (data.inbound_agent_version !== undefined) {
        payload.inbound_agent_version = data.inbound_agent_version;
      }
      if (data.outbound_agent_version !== undefined) {
        payload.outbound_agent_version = data.outbound_agent_version;
      }
      if (data.nickname) {
        payload.nickname = data.nickname;
      }
      if (data.inbound_webhook_url !== undefined) {
        payload.inbound_webhook_url = data.inbound_webhook_url;
      }

      // Make the API call
      const phoneNumberResponse = await this.client.phoneNumber.import(payload);

      return {
        success: true,
        data: phoneNumberResponse,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * List imported phone numbers
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async listPhoneNumbers() {
    try {
      const phoneNumbers = await this.client.phoneNumber.list();
      return {
        success: true,
        data: phoneNumbers,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Get a specific phone number
   * @param {string} phoneNumberId - The phone number ID
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getPhoneNumber(phoneNumberId) {
    try {
      const phoneNumber = await this.client.phoneNumber.retrieve(phoneNumberId);
      return {
        success: true,
        data: phoneNumber,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Update a phone number
   * @param {string} phoneNumberId - The phone number ID
   * @param {Object} data - Update data
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async updatePhoneNumber(phoneNumberId, data) {
    try {
      const updatedPhoneNumber = await this.client.phoneNumber.update(
        phoneNumberId,
        data
      );
      return {
        success: true,
        data: updatedPhoneNumber,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Delete a phone number
   * @param {string} phoneNumberId - The phone number ID
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async deletePhoneNumber(phoneNumberId) {
    try {
      await this.client.phoneNumber.delete(phoneNumberId);
      return {
        success: true,
        data: { phoneNumberId },
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Assign agents to a phone number
   * @param {string} phoneNumber - The phone number in E.164 format (+14157774444)
   * @param {Object} data - Assignment data
   * @param {string} [data.inbound_agent_id] - Agent ID for inbound calls
   * @param {string} [data.outbound_agent_id] - Agent ID for outbound calls
   * @param {number} [data.inbound_agent_version] - Version of inbound agent
   * @param {number} [data.outbound_agent_version] - Version of outbound agent
   * @param {string} [data.nickname] - Nickname for the number
   * @param {string[]} [data.allowed_inbound_country_list] - Allowed inbound countries (ISO 3166-1 alpha-2 codes)
   * @param {string[]} [data.allowed_outbound_country_list] - Allowed outbound countries (ISO 3166-1 alpha-2 codes)
   * @param {string[]} [data.inbound_allowed_countries] - DEPRECATED: Use allowed_inbound_country_list instead
   * @param {string[]} [data.outbound_allowed_countries] - DEPRECATED: Use allowed_outbound_country_list instead
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async assignAgentToPhoneNumber(phoneNumber, data) {
    try {
      // Validate phone number format (E.164)
      const phoneRegex = /^\+[1-9]\d{1,14}$/;
      if (!phoneRegex.test(phoneNumber)) {
        return {
          success: false,
          error: "phoneNumber must be in E.164 format (e.g., +14157774444)",
        };
      }

      // Prepare update payload
      const updatePayload = {};

      // Always include agent IDs - null means disable that direction
      if (data.inbound_agent_id !== undefined) {
        updatePayload.inbound_agent_id = data.inbound_agent_id; // Can be null to disable inbound
      }
      if (data.outbound_agent_id !== undefined) {
        updatePayload.outbound_agent_id = data.outbound_agent_id; // Can be null to disable outbound
      }
      // Only set version if agent ID is provided (version is only relevant when agent exists)
      if (data.inbound_agent_version !== undefined && data.inbound_agent_id !== null && data.inbound_agent_id !== undefined) {
        updatePayload.inbound_agent_version = data.inbound_agent_version;
      }
      if (data.outbound_agent_version !== undefined && data.outbound_agent_id !== null && data.outbound_agent_id !== undefined) {
        updatePayload.outbound_agent_version = data.outbound_agent_version;
      }
      if (data.nickname) {
        updatePayload.nickname = data.nickname;
      }
      // Add country restrictions - always include them (null means all countries allowed)
      // Retell API expects: allowed_inbound_country_list and allowed_outbound_country_list
      // Support both new field names and old field names for backward compatibility
      const inboundCountries = data.allowed_inbound_country_list !== undefined 
        ? data.allowed_inbound_country_list 
        : data.inbound_allowed_countries;
      const outboundCountries = data.allowed_outbound_country_list !== undefined 
        ? data.allowed_outbound_country_list 
        : data.outbound_allowed_countries;
      
      if (inboundCountries !== undefined) {
        // If it's an empty array or null, convert to null (Retell expects null for "all countries")
        if (
          inboundCountries === null ||
          (Array.isArray(inboundCountries) && inboundCountries.length === 0)
        ) {
          updatePayload.allowed_inbound_country_list = null;
        } else if (Array.isArray(inboundCountries)) {
          updatePayload.allowed_inbound_country_list = inboundCountries;
        }
      }
      
      if (outboundCountries !== undefined) {
        // If it's an empty array or null, convert to null (Retell expects null for "all countries")
        if (
          outboundCountries === null ||
          (Array.isArray(outboundCountries) && outboundCountries.length === 0)
        ) {
          updatePayload.allowed_outbound_country_list = null;
        } else if (Array.isArray(outboundCountries)) {
          updatePayload.allowed_outbound_country_list = outboundCountries;
        }
      }

      // Log the payload being sent to Retell for debugging
      console.log(`[Retell API] Updating phone number ${phoneNumber} with payload:`, JSON.stringify(updatePayload, null, 2));

      // Update the phone number with agent assignments
      const updatedPhoneNumber = await this.client.phoneNumber.update(
        phoneNumber,
        updatePayload
      );
      
      console.log(`[Retell API] Update response:`, JSON.stringify(updatedPhoneNumber, null, 2));

      return {
        success: true,
        data: updatedPhoneNumber,
      };
    } catch (error) {
      console.log("Error assigning agent to phone number:", error);
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Unassign agents from a phone number
   * @param {string} phoneNumber - The phone number in E.164 format (+14157774444)
   * @param {Object} options - Unassignment options
   * @param {boolean} [options.unassignInbound] - Whether to unassign inbound agent
   * @param {boolean} [options.unassignOutbound] - Whether to unassign outbound agent
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async unassignAgentFromPhoneNumber(phoneNumber, options = {}) {
    try {
      // Validate phone number format (E.164)
      const phoneRegex = /^\+[1-9]\d{1,14}$/;
      if (!phoneRegex.test(phoneNumber)) {
        return {
          success: false,
          error: "phoneNumber must be in E.164 format (e.g., +14157774444)",
        };
      }

      // Prepare update payload to unassign agents
      const updatePayload = {};

      if (options.unassignInbound !== false) {
        updatePayload.inbound_agent_id = null;
      }
      if (options.unassignOutbound !== false) {
        updatePayload.outbound_agent_id = null;
      }

      // Update the phone number to remove agent assignments
      const updatedPhoneNumber = await this.client.phoneNumber.update(
        phoneNumber,
        updatePayload
      );

      return {
        success: true,
        data: updatedPhoneNumber,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }
}

module.exports = RetellPhoneNumberAdapter;
