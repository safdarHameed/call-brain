const Retell = require("retell-sdk");

class RetellCallListAdapter {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.client = new Retell({
      apiKey: apiKey,
    });
  }

  /**
   * List calls for a given agent by agentId.
   * @param {string} agentId - The Retell agent ID
   * @param {Object} options - Additional options
   * @param {number} [options.limit=50] - Maximum number of calls to retrieve
   * @param {number} [options.skip=0] - Number of calls to skip (pagination)
   * @param {string} [options.sortOrder='descending'] - Sort order (ascending/descending)
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async listCallsByAgent(agentId, options = {}) {
    try {
      const { limit = 50, skip = 0, sortOrder = "descending" } = options;

      // Use Retell SDK to list calls with filter
      // Note: The SDK might not support filtering by agent yet,
      // so we use the direct API approach
      const response = await fetch("https://api.retellai.com/v2/list-calls", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filter_criteria: {
            agent_id: [agentId],
          },
          limit: limit,
          skip: skip,
          sort_order: sortOrder,
        }),
      });

      const body = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: body.error || body.message || "Failed to fetch calls",
        };
      }

      return { success: true, data: body };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }

  /**
   * Get a single call by call ID
   * @param {string} callId - The call ID
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getCall(callId) {
    try {
      const call = await this.client.call.retrieve(callId);
      return { success: true, data: call };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }

  /**
   * List all calls (without agent filter)
   * @param {Object} options - Options for listing calls
   * @param {number} [options.limit=50] - Maximum number of calls to retrieve
   * @param {number} [options.skip=0] - Number of calls to skip (pagination)
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async listAllCalls(options = {}) {
    try {
      const { limit = 50, skip = 0 } = options;

      // Use SDK's list method if available
      const calls = await this.client.call.list({
        limit: limit,
        // Note: SDK might not support skip/pagination yet
      });

      return { success: true, data: calls };
    } catch (error) {
      return { success: false, error: error.message || error };
    }
  }
}

module.exports = RetellCallListAdapter;
