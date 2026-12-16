class VapiPhoneNumberAdapter {
  /**
   * @param {string} apiKey - Vapi API key
   */
  constructor(apiKey) {
    this.apiKey = apiKey;
  }

  /**
   * Create a phone number in Vapi
   * @param {Object} data - Phone number creation data
   * @param {string} data.number - The phone number in E.164 format
   * @param {string} data.twilioAccountSid - Twilio Account SID
   * @param {string} data.twilioAuthToken - Twilio Auth Token
   * @param {string} [data.assistantId] - Assistant ID to bind to the number
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async createPhoneNumber(data) {
    try {
      // Validate required fields
      if (!data.number || !data.twilioAccountSid || !data.twilioAuthToken) {
        return {
          success: false,
          error: "number, twilioAccountSid, and twilioAuthToken are required",
        };
      }

      const response = await fetch("https://api.vapi.ai/phone-number", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          provider: "twilio",
          number: data.number,
          twilioAccountSid: data.twilioAccountSid,
          twilioAuthToken: data.twilioAuthToken,
          // assistantId: data.assistantId || "",
        }),
      });

      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }
      return { success: true, data: body };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }

  /**
   * Update a phone number in Vapi
   * @param {string} id - The phone number ID to update
   * @param {Object} data - Fields to update
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async updatePhoneNumber(id, data) {
    try {
      const response = await fetch(`https://api.vapi.ai/phone-number/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }
      return { success: true, data: body };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }

  /**
   * Delete a phone number in Vapi
   * @param {string} id - The phone number ID to delete
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async deletePhoneNumber(id) {
    try {
      const response = await fetch(`https://api.vapi.ai/phone-number/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      });
      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }
      return { success: true, data: body };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }

  /**
   * Assign assistant to a phone number
   * @param {string} phoneNumberId - The Vapi phone number ID
   * @param {Object} data - Assignment data
   * @param {string} data.assistantId - Assistant ID to assign
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async assignAssistantToPhoneNumber(phoneNumberId, data) {
    try {
      if (!data.assistantId) {
        return {
          success: false,
          error: "assistantId is required",
        };
      }

      const response = await fetch(
        `https://api.vapi.ai/phone-number/${phoneNumberId}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            assistantId: data.assistantId,
          }),
        }
      );

      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }
      return { success: true, data: body };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }

  /**
   * Unassign assistant from a phone number
   * @param {string} phoneNumberId - The Vapi phone number ID
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async unassignAssistantFromPhoneNumber(phoneNumberId) {
    try {
      const response = await fetch(
        `https://api.vapi.ai/phone-number/${phoneNumberId}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            assistantId: null,
          }),
        }
      );

      const body = await response.json();
      if (!response.ok) {
        return { success: false, error: body };
      }
      return { success: true, data: body };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }
}

module.exports = VapiPhoneNumberAdapter;
