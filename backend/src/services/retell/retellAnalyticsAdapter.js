const Retell = require("retell-sdk");

class RetellAnalyticsAdapter {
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
   * Fetch calls within a date range for specific agents
   * @param {Object} params
   * @param {string[]} params.agentIds - Array of agent IDs to filter by
   * @param {Object} params.timeRange - Time range configuration
   * @param {string} params.timeRange.start - Start date in ISO format
   * @param {string} params.timeRange.end - End date in ISO format
   * @returns {Promise<{success: boolean, data?: any[], error?: any}>}
   */
  async fetchCallsForAnalytics({ agentIds, timeRange }) {
    try {
      if (!agentIds || agentIds.length === 0) {
        return {
          success: true,
          data: [], // No agents, no calls
        };
      }

      // Convert ISO dates to Unix timestamps (milliseconds)
      const startTimestamp = new Date(timeRange.start).getTime();
      const endTimestamp = new Date(timeRange.end).getTime();

      // Fetch all calls with pagination
      let allCalls = [];
      let skip = 0;
      const limit = 1000; // Max per request

      while (true) {
        const response = await fetch("https://api.retellai.com/v2/list-calls", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            filter_criteria: {
              agent_id: agentIds, // Filter by user's agents
              start_timestamp: {
                lower_threshold: startTimestamp,
                upper_threshold: endTimestamp,
              },
            },
            limit: limit,
            skip: skip,
            sort_order: "descending",
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          return {
            success: false,
            error: error.message || "Failed to fetch calls",
          };
        }

        const batch = await response.json();

        // Retell returns array directly or in a data property
        const calls = Array.isArray(batch) ? batch : batch.data || [];

        if (calls.length === 0) break;

        allCalls.push(...calls);
        skip += limit;

        // If we got fewer than limit, we're done
        if (calls.length < limit) break;
      }

      return { success: true, data: allCalls };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Calculate analytics from call data
   * @param {Array} calls - Array of call objects
   * @returns {Object} Analytics metrics matching VAPI format
   */
  calculateAnalytics(calls) {
    if (!calls || calls.length === 0) {
      return this.getEmptyAnalytics();
    }

    // Group calls by agent for per-agent metrics
    const callsByAgent = calls.reduce((acc, call) => {
      const agentId = call.agent_id;
      if (!acc[agentId]) {
        acc[agentId] = [];
      }
      acc[agentId].push(call);
      return acc;
    }, {});

    // Calculate metrics for each query type (matching VAPI structure)
    const analytics = [];

    // 1. Total Call Duration
    analytics.push({
      name: "Total Call Duration",
      result: Object.entries(callsByAgent).map(([agentId, agentCalls]) => ({
        assistantId: agentId,
        value:
          agentCalls.reduce((sum, call) => sum + (call.duration_ms || 0), 0) /
          1000, // Convert to seconds
      })),
    });

    // 2. Number of Calls by Type
    const callsByType = {};
    calls.forEach((call) => {
      const key = `${call.call_type}_${call.agent_id}`;
      if (!callsByType[key]) {
        callsByType[key] = {
          type: call.call_type,
          assistantId: call.agent_id,
          count: 0,
        };
      }
      callsByType[key].count++;
    });
    analytics.push({
      name: "Number of Calls by Type",
      result: Object.values(callsByType),
    });

    // 3. Number of Failed Calls (by disconnection reason)
    const callsByEndReason = {};
    calls.forEach((call) => {
      if (call.disconnection_reason) {
        const key = `${call.disconnection_reason}_${call.agent_id}`;
        if (!callsByEndReason[key]) {
          callsByEndReason[key] = {
            endedReason: call.disconnection_reason,
            assistantId: call.agent_id,
            count: 0,
          };
        }
        callsByEndReason[key].count++;
      }
    });
    analytics.push({
      name: "Number of Failed Calls",
      result: Object.values(callsByEndReason),
    });

    // 4. Number of Calls by Assistant
    analytics.push({
      name: "Number of Calls by Assistant",
      result: Object.entries(callsByAgent).map(([agentId, agentCalls]) => ({
        assistantId: agentId,
        count: agentCalls.length,
      })),
    });

    // 5. Average Call Duration by Assistant
    analytics.push({
      name: "Average Call Duration by Assistant",
      result: Object.entries(callsByAgent).map(([agentId, agentCalls]) => {
        const totalDuration = agentCalls.reduce(
          (sum, call) => sum + (call.duration_ms || 0),
          0
        );
        return {
          assistantId: agentId,
          value:
            agentCalls.length > 0
              ? totalDuration / agentCalls.length / 1000
              : 0, // Convert to seconds
        };
      }),
    });

    // 6. Total Minutes
    analytics.push({
      name: "Total Minutes",
      result: Object.entries(callsByAgent).map(([agentId, agentCalls]) => ({
        assistantId: agentId,
        value:
          agentCalls.reduce((sum, call) => sum + (call.duration_ms || 0), 0) /
          60000, // Convert to minutes
      })),
    });

    // 7. Success Evaluation
    const callsBySuccess = {};
    calls.forEach((call) => {
      const successValue = call.call_analysis?.call_successful
        ? "true"
        : "false";
      const key = `${successValue}_${call.agent_id}`;
      if (!callsBySuccess[key]) {
        callsBySuccess[key] = {
          "analysis.successEvaluation": successValue,
          assistantId: call.agent_id,
          count: 0,
        };
      }
      callsBySuccess[key].count++;
    });
    analytics.push({
      name: "Success Evaluation",
      result: Object.values(callsBySuccess),
    });

    return analytics;
  }

  /**
   * Get empty analytics structure
   * @returns {Array} Empty analytics array
   */
  getEmptyAnalytics() {
    return [
      { name: "Total Call Duration", result: [] },
      { name: "Number of Calls by Type", result: [] },
      { name: "Number of Failed Calls", result: [] },
      { name: "Number of Calls by Assistant", result: [] },
      { name: "Average Call Duration by Assistant", result: [] },
      { name: "Total Minutes", result: [] },
      { name: "Success Evaluation", result: [] },
    ];
  }

  /**
   * Get analytics for multiple agents
   * @param {Object} params
   * @param {string[]} params.agentIds - Array of agent IDs
   * @param {Object} params.timeRange - Time range configuration
   * @param {string} params.timeRange.start - Start date in ISO format
   * @param {string} params.timeRange.end - End date in ISO format
   * @param {string} params.timeRange.step - Time step (not used for Retell, kept for compatibility)
   * @param {string} params.timezone - Timezone (not used for Retell, kept for compatibility)
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getAnalytics({ agentIds, timeRange, timezone = "UTC" }) {
    try {
      // Validate required parameters
      if (!timeRange || !timeRange.start || !timeRange.end) {
        return {
          success: false,
          error: "timeRange with start and end dates is required",
        };
      }

      if (!agentIds || agentIds.length === 0) {
        return {
          success: true,
          data: this.getEmptyAnalytics(),
        };
      }

      // Fetch all calls for the agents within time range
      const callsResult = await this.fetchCallsForAnalytics({
        agentIds,
        timeRange,
      });

      if (!callsResult.success) {
        return callsResult;
      }

      // Calculate analytics from the calls
      const analytics = this.calculateAnalytics(callsResult.data);

      return {
        success: true,
        data: analytics,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Get analytics for a specific agent
   * @param {Object} params
   * @param {string} params.agentId - Agent ID
   * @param {Object} params.timeRange - Time range configuration
   * @param {string} params.timezone - Timezone
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getAssistantAnalytics({ agentId, timeRange, timezone = "UTC" }) {
    try {
      // Get analytics for single agent
      const result = await this.getAnalytics({
        agentIds: [agentId],
        timeRange,
        timezone,
      });

      if (!result.success) {
        return result;
      }

      // Filter results to only this agent (already filtered, but ensure consistency)
      const filteredData = result.data.map((queryResult) => ({
        ...queryResult,
        result: queryResult.result.filter(
          (item) => item.assistantId === agentId
        ),
      }));

      return { success: true, data: filteredData };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }
}

module.exports = RetellAnalyticsAdapter;
