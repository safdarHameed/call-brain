import {
  AnalyticsQuery,
  ChartDataPoint,
  AnalyticsChartData,
} from "@/types/analytics";

/**
 * Process analytics data into chart-ready format
 * @param analytics Array of analytics queries from API
 * @returns Chart data organized by metric type
 */
export function processChartData(
  analytics: AnalyticsQuery[]
): AnalyticsChartData {
  const totalCallsQuery = analytics.find(
    (q) => q.name === "Number of Calls by Assistant"
  );
  const avgDurationQuery = analytics.find(
    (q) => q.name === "Average Call Duration by Assistant"
  );
  const successEvalQuery = analytics.find(
    (q) => q.name === "Success Evaluation"
  );

  // Process total calls by date
  const totalCallsMap = new Map<string, number>();
  totalCallsQuery?.result.forEach((item) => {
    // Validate and convert the date to local date string properly, handling timezone
    if (!item.date) return; // Skip if date is missing
    
    const dateObj = new Date(item.date);
    if (isNaN(dateObj.getTime())) {
      console.warn(`Invalid date value: ${item.date}`);
      return; // Skip invalid dates
    }
    
    const date = dateObj.toISOString().split("T")[0];
    totalCallsMap.set(
      date,
      (totalCallsMap.get(date) || 0) + parseInt(item.countId || "0", 10)
    );
  });

  // Process average duration by date
  const avgDurationMap = new Map<string, { sum: number; count: number }>();
  avgDurationQuery?.result.forEach((item) => {
    // Validate and convert the date to local date string properly
    if (!item.date) return; // Skip if date is missing
    
    const dateObj = new Date(item.date);
    if (isNaN(dateObj.getTime())) {
      console.warn(`Invalid date value: ${item.date}`);
      return; // Skip invalid dates
    }
    
    const date = dateObj.toISOString().split("T")[0];
    const current = avgDurationMap.get(date) || { sum: 0, count: 0 };
    avgDurationMap.set(date, {
      sum: current.sum + (item.avgDuration || 0),
      count: current.count + 1,
    });
  });

  // Process success rate by date
  const successMap = new Map<string, { total: number; successful: number }>();
  successEvalQuery?.result.forEach((item) => {
    // Validate and convert the date to local date string properly
    if (!item.date) return; // Skip if date is missing
    
    const dateObj = new Date(item.date);
    if (isNaN(dateObj.getTime())) {
      console.warn(`Invalid date value: ${item.date}`);
      return; // Skip invalid dates
    }
    
    const date = dateObj.toISOString().split("T")[0];
    const current = successMap.get(date) || { total: 0, successful: 0 };
    const count = parseInt(item.countId || "0", 10);

    successMap.set(date, {
      total: current.total + count,
      successful:
        current.successful +
        (item["analysis.successEvaluation"] === "true" ? count : 0),
    });
  });

  // Convert to chart data format
  const allDates = new Set([
    ...totalCallsMap.keys(),
    ...avgDurationMap.keys(),
    ...successMap.keys(),
  ]);

  const sortedDates = Array.from(allDates).sort();

  const totalCalls: ChartDataPoint[] = sortedDates.map((date) => ({
    date,
    value: totalCallsMap.get(date) || 0,
    label: `${totalCallsMap.get(date) || 0} calls`,
  }));

  const avgDuration: ChartDataPoint[] = sortedDates.map((date) => {
    const data = avgDurationMap.get(date);
    const value = data ? data.sum / data.count : 0;
    return {
      date,
      value,
      label: `${Math.round(value * 10) / 10}m avg`,
    };
  });

  const successRate: ChartDataPoint[] = sortedDates.map((date) => {
    const data = successMap.get(date);
    const value =
      data && data.total > 0 ? (data.successful / data.total) * 100 : 0;
    return {
      date,
      value,
      label: `${Math.round(value * 10) / 10}% success`,
    };
  });

  return {
    totalCalls,
    avgDuration,
    successRate,
  };
}

/**
 * Convert chart data to Recharts format with all dates in range
 * @param chartData Chart data from processChartData
 * @param startDate Start date of the range
 * @param endDate End date of the range
 * @returns Recharts-compatible data array with all dates filled
 */
export function convertToRechartsData(
  chartData: AnalyticsChartData,
  startDate?: Date,
  endDate?: Date
) {
  const { totalCalls, avgDuration, successRate } = chartData;

  // If we have start and end dates, generate all dates in range
  let allDates: string[] = [];

  if (startDate && endDate) {
    const current = new Date(startDate);
    const end = new Date(endDate);

    // Add one extra day to account for timezone shift
    end.setDate(end.getDate() + 1);

    // Remove the first day to start from the actual selected start date
    current.setDate(current.getDate() + 1);

    // Simple date comparison - include end date
    while (current <= end) {
      const dateStr = current.toISOString().split("T")[0];
      allDates.push(dateStr);
      current.setDate(current.getDate() + 1);
    }
  } else {
    // Fallback to existing dates from data
    const existingDates = new Set([
      ...totalCalls.map((d) => d.date),
      ...avgDuration.map((d) => d.date),
      ...successRate.map((d) => d.date),
    ]);
    allDates = Array.from(existingDates).sort();
  }

  return allDates.map((date) => {
    const callsData = totalCalls.find((d) => d.date === date);
    const durationData = avgDuration.find((d) => d.date === date);
    const successData = successRate.find((d) => d.date === date);

    return {
      date: formatChartDate(date),
      calls: callsData?.value || 0,
      duration: durationData?.value || 0,
      successRate: successData?.value || 0,
      // For tooltips
      callsLabel: callsData?.label || "0 calls",
      durationLabel: durationData?.label || "0m avg",
      successLabel: successData?.label || "0% success",
    };
  });
}

/**
 * Format date for chart display
 * @param dateString ISO date string
 * @returns Formatted date string
 */
export function formatChartDate(dateString: string): string {
  if (!dateString) return "Invalid Date";
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    console.warn(`Invalid date string in formatChartDate: ${dateString}`);
    return "Invalid Date";
  }
  
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/**
 * Get chart color based on metric type
 * @param metricType Type of metric (calls, duration, success)
 * @returns Hex color for Recharts
 */
export function getChartColor(
  metricType: "calls" | "duration" | "success"
): string {
  switch (metricType) {
    case "calls":
      return "#3b82f6"; // Blue
    case "duration":
      return "#10b981"; // Green
    case "success":
      return "#f59e0b"; // Amber
    default:
      return "#3b82f6";
  }
}
