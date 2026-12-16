import { AnalyticsQuery, AnalyticsMetrics } from "@/types/analytics";

/**
 * Process analytics data to extract key metrics
 * @param analytics Array of analytics queries from API
 * @returns Processed metrics for UI display
 */
export function processAnalyticsMetrics(
  analytics: AnalyticsQuery[]
): AnalyticsMetrics {
  const totalCallsQuery = analytics.find(
    (q) => q.name === "Number of Calls by Assistant"
  );
  const avgDurationQuery = analytics.find(
    (q) => q.name === "Average Call Duration by Assistant"
  );
  // Use "Total Minutes" query for Retell (already in minutes)
  const totalMinutesQuery = analytics.find((q) => q.name === "Total Minutes");
  const totalDurationQuery = analytics.find(
    (q) => q.name === "Total Call Duration"
  );
  const callsByTypeQuery = analytics.find(
    (q) => q.name === "Number of Calls by Type"
  );
  const failedCallsQuery = analytics.find(
    (q) => q.name === "Number of Failed Calls"
  );
  const successEvalQuery = analytics.find(
    (q) => q.name === "Success Evaluation"
  );

  // Calculate total calls
  const totalCalls =
    totalCallsQuery?.result.reduce((sum, item) => {
      return sum + parseInt(item.count || item.countId || "0", 10);
    }, 0) || 0;

  // Calculate average duration (in seconds, convert to minutes)
  const avgDurationData = avgDurationQuery?.result || [];
  const avgDuration =
    avgDurationData.length > 0
      ? avgDurationData.reduce(
          (sum, item) => sum + (item.value || item.avgDuration || 0),
          0
        ) /
        avgDurationData.length /
        60 // Convert seconds to minutes
      : 0;

  // Calculate total duration (in minutes)
  // Try "Total Minutes" first (Retell), fallback to "Total Call Duration" (VAPI, convert to minutes)
  const totalDuration =
    totalMinutesQuery?.result.reduce((sum, item) => {
      return sum + (item.value || item.sumDuration || 0); // Already in minutes
    }, 0) ||
    totalDurationQuery?.result.reduce((sum, item) => {
      return sum + (item.value || item.sumDuration || 0) / 60; // Convert seconds to minutes
    }, 0) ||
    0;
  // Calculate success rate
  const successData = successEvalQuery?.result || [];
  const successfulCalls = successData
    .filter((item) => item["analysis.successEvaluation"] === "true")
    .reduce(
      (sum, item) => sum + parseInt(item.count || item.countId || "0", 10),
      0
    );

  const successRate = totalCalls > 0 ? (successfulCalls / totalCalls) * 100 : 0;

  // Group calls by type
  const callsByType: { [key: string]: number } = {};
  callsByTypeQuery?.result.forEach((item) => {
    const type = item.type || "Unknown";
    callsByType[type] =
      (callsByType[type] || 0) +
      parseInt(item.count || item.countId || "0", 10);
  });

  // Group failure reasons
  const failureReasons: { [key: string]: number } = {};
  failedCallsQuery?.result.forEach((item) => {
    const reason = item.endedReason || "Unknown";
    failureReasons[reason] =
      (failureReasons[reason] || 0) +
      parseInt(item.count || item.countId || "0", 10);
  });

  return {
    totalCalls,
    avgDuration,
    successRate,
    totalDuration,
    callsByType,
    failureReasons,
  };
}

/**
 * Format duration in minutes to human readable string
 * @param minutes Duration in minutes
 * @returns Formatted duration string
 */
export function formatDuration(minutes: number): string {
  if (minutes < 1) {
    return `${Math.round(minutes * 60)}s`;
  } else if (minutes < 60) {
    // Format as minutes and seconds for better readability
    const wholeMinutes = Math.floor(minutes);
    const seconds = Math.round((minutes - wholeMinutes) * 60);
    if (seconds === 0) {
      return `${wholeMinutes}m`;
    } else {
      return `${wholeMinutes}m ${seconds}s`;
    }
  } else {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);
    return `${hours}h ${remainingMinutes}m`;
  }
}

/**
 * Format percentage with proper decimals
 * @param value Percentage value
 * @returns Formatted percentage string
 */
export function formatPercentage(value: number): string {
  return `${Math.round(value * 10) / 10}%`;
}

/**
 * Calculate percentage change between two values
 * @param current Current value
 * @param previous Previous value
 * @returns Percentage change
 */
export function calculatePercentageChange(
  current: number,
  previous: number
): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

/**
 * Format number with commas for thousands
 * @param value Number to format
 * @returns Formatted number string
 */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(Math.round(value));
}

/**
 * Alias for processAnalyticsMetrics to maintain compatibility
 * @param analytics Array of analytics queries from API
 * @returns Processed metrics for UI display
 */
export const calculateMetrics = processAnalyticsMetrics;
