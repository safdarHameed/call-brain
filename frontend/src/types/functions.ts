// Base function tool interface
export interface FunctionTool {
  id: string;
  name: string;
  provider: "retell" | "vapi";
  url?: string; // For Retell
  description: string;
  speak_during_execution?: boolean; // Retell only
  speak_after_execution?: boolean; // Retell only
  execution_message_description?: string; // Retell only
  timeout_ms?: number; // Retell (milliseconds)
  parameters: {
    type: string;
    properties: Record<string, any>;
    required?: string[];
  };
  isActive: boolean;
  isBuiltIn?: boolean; // Add this line
  linkedToAgents: string[];
  createdAt: string;
  updatedAt: string;

  // VAPI specific fields
  type?: "function"; // VAPI only
  async?: boolean; // VAPI only
  function?: {
    name: string;
    description: string;
    parameters: {
      type: string;
      properties: Record<string, any>;
      required?: string[];
    };
  }; // VAPI only
  server?: {
    url: string;
    timeoutSeconds?: number;
  }; // VAPI only
}

// API Response interfaces
export interface FunctionToolListResponse {
  success: boolean;
  data: {
    tools: FunctionTool[];
    count: number;
    selectedProvider: "retell" | "vapi";
  };
  message: string;
}

export interface FunctionToolResponse {
  success: boolean;
  data: {
    tool: FunctionTool;
  };
  message: string;
}

export interface DeleteFunctionToolResponse {
  success: boolean;
  data: {
    removedFromAgents: number;
    affectedAgents: string[];
  };
  message: string;
}

// Create/Update request interfaces
export interface CreateRetellFunctionRequest {
  name: string;
  url: string;
  description: string;
  speak_during_execution?: boolean;
  speak_after_execution?: boolean;
  execution_message_description?: string;
  timeout_ms?: number;
  parameters: {
    type: string;
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface CreateVapiFunctionRequest {
  type: "function";
  async?: boolean;
  function: {
    name: string;
    description: string;
    parameters: {
      type: string;
      properties: Record<string, any>;
      required?: string[];
    };
  };
  server: {
    url: string;
    timeoutSeconds?: number;
  };
}

export type CreateFunctionRequest =
  | CreateRetellFunctionRequest
  | CreateVapiFunctionRequest;
export type UpdateFunctionRequest = Partial<CreateFunctionRequest>;

// Constants
export const FUNCTION_DEFAULTS = {
  TIMEOUT_MS: 10000,
  TIMEOUT_SECONDS: 10,
  SPEAK_DURING_EXECUTION: false,
  SPEAK_AFTER_EXECUTION: false,
  ASYNC: false,
  TYPE: "function" as const,
} as const;

export const FUNCTION_VALIDATION = {
  NAME_MAX_LENGTH: 100,
  DESCRIPTION_MAX_LENGTH: 500,
  URL_REQUIRED: true,
  TIMEOUT_MIN_MS: 1000,
  TIMEOUT_MAX_MS: 600000,
  TIMEOUT_MIN_SECONDS: 1,
  TIMEOUT_MAX_SECONDS: 299,
} as const;

// Common parameter types for function schemas
export const COMMON_PARAMETER_TYPES = [
  { value: "string", label: "String" },
  { value: "number", label: "Number" },
  { value: "integer", label: "Integer" },
  { value: "boolean", label: "Boolean" },
  { value: "array", label: "Array" },
  { value: "object", label: "Object" },
] as const;
