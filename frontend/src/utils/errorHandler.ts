import { ERROR_MESSAGES } from "@/constants/agentDefaults";

export interface ApiError {
  message: string;
  statusCode?: number;
  code?: string;
}

export function handleApiError(error: any, fallbackMessage: string): string {
  if (error?.response?.data?.error && typeof(error?.response?.data?.error) === 'string') {
  return error.response.data.error;
}
  // Check if it's an axios error with response data
  if (error?.response?.data?.error?.message) {
    return error.response.data.error.message;
  }


  // Check for new AppError format (from our refactored backend)
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  // Check if it's a network error
  if (error?.code === "NETWORK_ERROR" || error?.message === "Network Error") {
    return "Network error. Please check your connection and try again.";
  }

  // Check if it's a timeout error
  if (error?.code === "ECONNABORTED") {
    return "Request timeout. Please try again.";
  }

  // Return the error message if it exists, otherwise use fallback
  return error?.message || fallbackMessage;
}

// Helper function to check if error is a GHL token expired error
export function isGhlTokenExpiredError(error: any): boolean {
  return error?.response?.data?.code === "GHL_TOKEN_EXPIRED";
}

// Helper function to check if error is a GHL not installed error
export function isGhlNotInstalledError(error: any): boolean {
  return error?.response?.data?.code === "GHL_NOT_INSTALLED" || error?.response?.data?.code === "NOT_INSTALLED";
}

// Helper function to check if error is a resource limit error (both old and new formats)
export function isResourceLimitError(error: any): boolean {
  // Check old format
  if (
    error?.response?.data?.code === "DOWNGRADE_RESOURCE_LIMIT_EXCEEDED" ||
    error?.response?.data?.code === "RESOURCE_LIMIT_EXCEEDED"
  ) {
    return true;
  }

  // Check new format from global error handler
  if (error?.response?.data?.error?.message) {
    const message = error.response.data.error.message.toLowerCase();
    return (
      message.includes("exceed") ||
      message.includes("limit") ||
      message.includes("reduce your usage") ||
      message.includes("delete some clients")
    );
  }

  // Check direct message format (fallback)
  if (error?.response?.data?.message) {
    const message = error.response.data.message.toLowerCase();
    return (
      message.includes("exceed") ||
      message.includes("limit") ||
      message.includes("reduce your usage") ||
      message.includes("delete some clients")
    );
  }

  return false;
}

// Helper function to extract resource limit error details
export function getResourceLimitErrorDetails(error: any): any {
  // Return old format if available
  if (error?.response?.data?.code) {
    return error.response.data;
  }

  // Return new format from global error handler
  if (error?.response?.data?.error?.message) {
    const message = error.response.data.error.message;
    return parseResourceLimitMessage(message);
  }

  // Return direct message format (fallback)
  if (error?.response?.data?.message) {
    const message = error.response.data.message;
    return parseResourceLimitMessage(message);
  }

  return null;
}

// Helper function to parse resource limit message and extract details
function parseResourceLimitMessage(message: string): any {
  // Example message: "You currently exceed the limits for: voice agents (2/1). Please reduce your usage before downgrading."

  const resourceMatches = message.match(/(\w+(?:\s+\w+)*)\s*\((\d+)\/(\d+)\)/g);

  if (!resourceMatches) {
    // Fallback to simple format
    return {
      code: "RESOURCE_LIMIT_EXCEEDED",
      message: message,
      statusCode: 400,
    };
  }

  const exceededResources: string[] = [];
  const currentUsage: any = {};
  const newLimits: any = {};

  resourceMatches.forEach((match) => {
    // Extract resource name and numbers
    const resourceMatch = match.match(/(\w+(?:\s+\w+)*)\s*\((\d+)\/(\d+)\)/);
    if (resourceMatch) {
      const [, resourceName, current, limit] = resourceMatch;
      const normalizedResourceName = resourceName
        .toLowerCase()
        .replace(/\s+/g, "_");

      exceededResources.push(normalizedResourceName);
      currentUsage[normalizedResourceName] = {
        used: parseInt(current),
        limit: parseInt(limit),
        remaining: 0,
      };
      newLimits[normalizedResourceName] = parseInt(limit);
    }
  });

  return {
    code: "RESOURCE_LIMIT_EXCEEDED",
    message: message,
    statusCode: 400,
    details: {
      exceededResources,
      currentUsage,
      newLimits,
    },
  };
}

export function getErrorMessage(
  operation: "create" | "update" | "delete"
): string {
  switch (operation) {
    case "create":
      return ERROR_MESSAGES.CREATE_FAILED;
    case "update":
      return ERROR_MESSAGES.UPDATE_FAILED;
    case "delete":
      return ERROR_MESSAGES.DELETE_FAILED;
    default:
      return ERROR_MESSAGES.GENERIC_ERROR;
  }
}
