const CallLog = require("../../models/callLog");

/**
 * Database-based analytics adapter
 * Queries CallLog collection directly instead of external APIs
 * Much faster and more reliable than API-based analytics
 */
class DatabaseAnalyticsAdapter {
  /**
   * Get analytics from database call logs
   * @param {Object} params
   * @param {string[]} params.assistantIds - Array of assistant/agent IDs to filter by
   * @param {Object} params.timeRange - Time range configuration
   * @param {string} params.timeRange.start - Start date in ISO format
   * @param {string} params.timeRange.end - End date in ISO format
   * @param {string} params.timeRange.step - Time step (day, hour, week, month)
   * @param {string} params.timezone - Timezone (default: "UTC")
   * @param {string} params.provider - Provider type ("vapi" or "retell")
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getAnalytics({ assistantIds, timeRange, timezone = "UTC", provider }) {
    try {
      // Validate required parameters
      if (!timeRange || !timeRange.start || !timeRange.end) {
        return {
          success: false,
          error: "timeRange with start and end dates is required",
        };
      }

      if (!assistantIds || assistantIds.length === 0) {
        return {
          success: true,
          data: this.getEmptyAnalytics(),
        };
      }

      // Convert ISO dates to Date objects
      const startDate = new Date(timeRange.start);
      const endDate = new Date(timeRange.end);

      // Query call logs from database
      const callLogs = await CallLog.find({
        assistantId: { $in: assistantIds },
        provider: provider,
        startTime: {
          $gte: startDate,
          $lte: endDate,
        },
      }).lean(); // Use lean() for better performance

      if (!callLogs || callLogs.length === 0) {
        return {
          success: true,
          data: this.getEmptyAnalytics(),
        };
      }

      // Calculate analytics from call logs
      const analytics = this.calculateAnalytics(callLogs);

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
   * Get analytics for a specific assistant
   * @param {Object} params
   * @param {string} params.assistantId - Assistant ID to filter by
   * @param {Object} params.timeRange - Time range configuration
   * @param {string} params.timezone - Timezone
   * @param {string} params.provider - Provider type
   * @returns {Promise<{success: boolean, data?: any, error?: any}>}
   */
  async getAssistantAnalytics({
    assistantId,
    timeRange,
    timezone = "UTC",
    provider,
  }) {
    try {
      // Get analytics for single assistant
      const result = await this.getAnalytics({
        assistantIds: [assistantId],
        timeRange,
        timezone,
        provider,
      });

      if (!result.success) {
        return result;
      }

      // Filter results to only this assistant (already filtered, but ensure consistency)
      const filteredData = result.data.map((queryResult) => ({
        ...queryResult,
        result: queryResult.result.filter(
          (item) => item.assistantId === assistantId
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

  /**
   * Calculate analytics from call logs
   * Returns same format as VAPI/Retell adapters for compatibility
   * @param {Array} callLogs - Array of call log documents
   * @returns {Array} Analytics queries matching VAPI format
   */
  /**
   * Calculate analytics from call logs
   * Returns same format as VAPI/Retell adapters for compatibility
   * @param {Array} callLogs - Array of call log documents
   * @returns {Array} Analytics queries matching VAPI format
   */
  calculateAnalytics(callLogs) {
    if (!callLogs || callLogs.length === 0) {
      return this.getEmptyAnalytics();
    }

    // Helper to format date as YYYY-MM-DD
    const formatDate = (date) => {
      if (!date) return null;
      try {
        return new Date(date).toISOString().split("T")[0];
      } catch (e) {
        return null;
      }
    };

    // Initialize groupings
    const durationByDate = {}; // Total Call Duration
    const callsByTypeByDate = {}; // Number of Calls by Type
    const failedCallsByDate = {}; // Number of Failed Calls
    const callsByAssistantByDate = {}; // Number of Calls by Assistant
    const avgDurationByDate = {}; // Average Call Duration by Assistant (intermediate)
    const successEvalByDate = {}; // Success Evaluation

    // Process each log
    callLogs.forEach((log) => {
      const date = formatDate(log.startTime || log.createdAt);
      if (!date) return;

      const assistantId = log.assistantId || "Unknown";
      
      // 1. Total Call Duration & Average Duration & Total Minutes
      // Key: assistantId_date
      const durKey = `${assistantId}_${date}`;
      if (!durationByDate[durKey]) {
        durationByDate[durKey] = {
          assistantId,
          date,
          sumDuration: 0,
          count: 0,
        };
      }
      // Use durationMs if available (Retell), otherwise duration (VAPI)
      const duration = log.durationMs
        ? log.durationMs / 1000
        : log.duration || 0;
      durationByDate[durKey].sumDuration += duration;
      durationByDate[durKey].count += 1;

      // 2. Number of Calls by Type
      const type = log.callType || log.callDirection || "Unknown";
      const typeKey = `${type}_${assistantId}_${date}`;
      if (!callsByTypeByDate[typeKey]) {
        callsByTypeByDate[typeKey] = {
          type,
          assistantId,
          date,
          count: 0,
        };
      }
      callsByTypeByDate[typeKey].count += 1;

      // 3. Number of Failed Calls
      const reason = log.endedReason || log.disconnectionReason;
      if (reason) {
        const failKey = `${reason}_${assistantId}_${date}`;
        if (!failedCallsByDate[failKey]) {
          failedCallsByDate[failKey] = {
            endedReason: reason,
            assistantId,
            date,
            count: 0,
          };
        }
        failedCallsByDate[failKey].count += 1;
      }

      // 4. Number of Calls by Assistant
      const callKey = `${assistantId}_${date}`;
      if (!callsByAssistantByDate[callKey]) {
        callsByAssistantByDate[callKey] = {
          assistantId,
          date,
          count: 0,
        };
      }
      callsByAssistantByDate[callKey].count += 1;

      // 5. Success Evaluation
      let successValue = "false";
      if (log.callSuccessful === true) {
        successValue = "true";
      } else if (log.successEvaluation === "true") {
        successValue = "true";
      }
      // Vapi expects string "true"/"false" in 'analysis.successEvaluation'
      const successKey = `${successValue}_${assistantId}_${date}`;
      if (!successEvalByDate[successKey]) {
        successEvalByDate[successKey] = {
          "analysis.successEvaluation": successValue,
          assistantId,
          date,
          count: 0,
        };
      }
      successEvalByDate[successKey].count += 1;
    });

    const analytics = [];

    // 1. Total Call Duration (in seconds)
    analytics.push({
      name: "Total Call Duration",
      result: Object.values(durationByDate).map(item => ({
        assistantId: item.assistantId,
        date: item.date,
        value: item.sumDuration
      })),
    });

    // 2. Number of Calls by Type
    analytics.push({
      name: "Number of Calls by Type",
      result: Object.values(callsByTypeByDate),
    });

    // 3. Number of Failed Calls
    analytics.push({
      name: "Number of Failed Calls",
      result: Object.values(failedCallsByDate),
    });

    // 4. Number of Calls by Assistant
    analytics.push({
      name: "Number of Calls by Assistant",
      result: Object.values(callsByAssistantByDate).map(item => ({
        assistantId: item.assistantId,
        date: item.date,
        count: item.count,
        countId: item.count.toString() // API compatibility
      })),
    });

    // 5. Average Call Duration by Assistant (in seconds)
    analytics.push({
      name: "Average Call Duration by Assistant",
      result: Object.values(durationByDate).map(item => ({
        assistantId: item.assistantId,
        date: item.date,
        avgDuration: item.count > 0 ? item.sumDuration / item.count : 0,
        value: item.count > 0 ? item.sumDuration / item.count : 0 // API compatibility
      })),
    });

    // 6. Total Minutes
    analytics.push({
      name: "Total Minutes",
      result: Object.values(durationByDate).map(item => ({
        assistantId: item.assistantId,
        date: item.date,
        value: item.sumDuration / 60
      })),
    });

    // 7. Success Evaluation
    analytics.push({
      name: "Success Evaluation",
      result: Object.values(successEvalByDate).map(item => ({
        "analysis.successEvaluation": item["analysis.successEvaluation"],
        assistantId: item.assistantId,
        date: item.date,
        count: item.count,
        countId: item.count.toString()
      })),
    });

    return analytics;
  }

  /**
   * Get empty analytics structure
   * @returns {Array} Empty analytics array matching VAPI format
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
}

module.exports = DatabaseAnalyticsAdapter;
