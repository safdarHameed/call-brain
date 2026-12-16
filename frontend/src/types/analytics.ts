// Analytics API Types

export interface AnalyticsTimeRange {
  start: string;
  end: string;
  step: string;
  timezone: string;
}

export interface AnalyticsDataPoint {
  date: string;
  assistantId: string;
  [key: string]: any; // For dynamic fields like sumDuration, countId, avgDuration, etc.
}

export interface AnalyticsQuery {
  name: string;
  timeRange: AnalyticsTimeRange;
  result: AnalyticsDataPoint[];
}

export interface AnalyticsResponse {
  analytics: AnalyticsQuery[];
  timeRange: {
    start: string;
    end: string;
    step: string;
  };
  timezone: string;
  provider: string;
  clientAssistantIds: string[];
  totalAgents: number;
}

export interface AssistantAnalyticsResponse {
  analytics: AnalyticsQuery[];
  assistantId: string;
  assistantName: string;
  timeRange: {
    start: string;
    end: string;
    step: string;
  };
  timezone: string;
  provider: string;
}

export interface AnalyticsParams {
  start: string;
  end: string;
  step?: string;
  timezone?: string;
}

// Processed metrics for UI display
export interface AnalyticsMetrics {
  totalCalls: number;
  avgDuration: number;
  successRate: number;
  totalDuration: number;
  callsByType: { [key: string]: number };
  failureReasons: { [key: string]: number };
}

// Chart data for visualization
export interface ChartDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface AnalyticsChartData {
  totalCalls: ChartDataPoint[];
  avgDuration: ChartDataPoint[];
  successRate: ChartDataPoint[];
}

// API Response wrapper
export interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}
