const fetch = require("node-fetch");

class VapiCallListAdapter {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = "https://api.vapi.ai";
  }

  /**
   * List calls for a given assistant (agent) by assistantId.
   * @param {string} assistantId
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async listCallsByAgent(assistantId) {
    try {
      const response = await fetch(
        `${this.baseUrl}/call?assistantId=${encodeURIComponent(assistantId)}`,
        {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${this.apiKey}`,
            "Content-Type": "application/json"
          }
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

  // Stub for future expansion
  async getCall(id) {
    return null;
  }
}

module.exports = VapiCallListAdapter;
