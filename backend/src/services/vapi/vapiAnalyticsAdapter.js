const { default: axios } = require("axios");

class VapiAnalyticsAdapter {
  /**
   * @param {string} apiKey - Vapi API key
   */
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = "https://api.vapi.ai";
  }

  /**
   * Get predefined analytics queries template
   * @param {Object} timeRange - Time range configuration
   * @param {string} timeRange.start - Start date in ISO format
   * @param {string} timeRange.end - End date in ISO format
   * @param {string} timeRange.step - Time step (day, hour, etc.)
   * @param {string} timezone - Timezone (e.g., "Asia/Karachi")
   * @returns {Array} Array of analytics queries
   */
  getAnalyticsQueries(timeRange, timezone) {
    return [
      {
        name: "Total Call Duration",
        table: "call",
        operations: [
          {
            operation: "sum",
            column: "duration",
          },
        ],
        timeRange: {
          start: timeRange.start,
          end: timeRange.end,
          step: timeRange.step,
          timezone: timezone,
        },
        groupBy: ["assistantId"],
      },
      {
        name: "Number of Calls by Type",
        table: "call",
        operations: [
          {
            operation: "count",
            column: "id",
          },
        ],
        groupBy: ["type", "assistantId"],
        timeRange: {
          start: timeRange.start,
          end: timeRange.end,
          step: timeRange.step,
          timezone: timezone,
        },
      },
      {
        name: "Number of Failed Calls",
        table: "call",
        operations: [
          {
            operation: "count",
            column: "id",
          },
        ],
        groupBy: ["endedReason", "assistantId"],
        timeRange: {
          start: timeRange.start,
          end: timeRange.end,
          step: timeRange.step,
          timezone: timezone,
        },
      },
      {
        name: "Number of Calls by Assistant",
        table: "call",
        operations: [
          {
            operation: "count",
            column: "id",
          },
        ],
        groupBy: ["assistantId"],
        timeRange: {
          start: timeRange.start,
          end: timeRange.end,
          step: timeRange.step,
          timezone: timezone,
        },
      },
      {
        name: "Average Call Duration by Assistant",
        table: "call",
        operations: [
          {
            operation: "avg",
            column: "duration",
          },
        ],
        groupBy: ["assistantId"],
        timeRange: {
          start: timeRange.start,
          end: timeRange.end,
          step: timeRange.step,
          timezone: timezone,
        },
      },
      {
        name: "Total Minutes",
        table: "call",
        operations: [
          {
            operation: "sum",
            column: "duration",
          },
        ],
        timeRange: {
          start: timeRange.start,
          end: timeRange.end,
          step: timeRange.step,
          timezone: timezone,
        },
        groupBy: ["assistantId"],
      },
      {
        name: "Success Evaluation",
        table: "call",
        operations: [
          {
            operation: "count",
            column: "id",
          },
        ],
        groupBy: ["analysis.successEvaluation", "assistantId"],
        timeRange: {
          start: timeRange.start,
          end: timeRange.end,
          step: timeRange.step,
          timezone: timezone,
        },
      },
    ];
  }

  /**
   * Execute analytics queries on VAPI
   * @param {Object} params - Analytics parameters
   * @param {Object} params.timeRange - Time range configuration
   * @param {string} params.timeRange.start - Start date in ISO format
   * @param {string} params.timeRange.end - End date in ISO format
   * @param {string} params.timeRange.step - Time step (default: "day")
   * @param {string} params.timezone - Timezone (default: "UTC")
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getAnalytics({ timeRange, timezone = "UTC" }) {
    try {
      // Validate required parameters
      if (!timeRange || !timeRange.start || !timeRange.end) {
        return {
          success: false,
          error: "timeRange with start and end dates is required",
        };
      }

      // Set default step if not provided
      const finalTimeRange = {
        start: timeRange.start,
        end: timeRange.end,
        step: timeRange.step || "day",
      };

      // Get predefined queries with dynamic time range and timezone
      const queries = this.getAnalyticsQueries(finalTimeRange, timezone);

      // Prepare request body
      const requestBody = {
        queries: queries,
      };

      // Make API request to VAPI analytics endpoint
      const response = await axios.post(
        `${this.baseUrl}/analytics`,
        requestBody,
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
          },
        }
      );

      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  /**
   * Get analytics for a specific assistant
   * @param {Object} params - Analytics parameters
   * @param {string} params.assistantId - Assistant ID to filter by
   * @param {Object} params.timeRange - Time range configuration
   * @param {string} params.timezone - Timezone (default: "UTC")
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getAssistantAnalytics({ assistantId, timeRange, timezone = "UTC" }) {
    try {
      // Get all analytics first
      const result = await this.getAnalytics({ timeRange, timezone });

      if (!result.success) {
        return result;
      }

      // Filter results for specific assistant
      const filteredData = result.data.map((queryResult) => ({
        ...queryResult,
        data: queryResult.data
          ? queryResult.data.filter((item) => item.assistantId === assistantId)
          : [],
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

module.exports = VapiAnalyticsAdapter;
