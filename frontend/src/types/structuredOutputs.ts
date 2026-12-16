export interface GhlFieldMapping {
  propertyName: string;
  ghlCustomField: {
    id: string;
    name?: string;
    fieldKey?: string;
    dataType?: string;
  } | null;
  missingOnGHL?: boolean;
}

export interface StructuredOutput {
  id: string;
  name: string;
  vapiStructuredOutputId: string;
  schema: JSONSchema;
  ghlFieldMappings: GhlFieldMapping[];
  assistantIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface JSONSchema {
  type: "object";
  properties: Record<string, JSONSchemaProperty>;
  required?: string[];
}

export interface JSONSchemaProperty {
  type: "string" | "number" | "boolean" | "array" | "object";
  description?: string;
  enum?: (string | number)[];
  items?: JSONSchemaProperty;
  properties?: Record<string, JSONSchemaProperty>;
  required?: string[];
}

export interface StructuredOutputListResponse {
  success: boolean;
  data: StructuredOutput[];
}

export interface StructuredOutputResponse {
  success: boolean;
  data: StructuredOutput;
}

export interface CreateStructuredOutputRequest {
  name: string;
  schema: JSONSchema;
  description?: string;
  ghlFieldMappings?: GhlFieldMapping[];
  assistantIds?: string[];
}

export interface UpdateStructuredOutputRequest {
  name?: string;
  schema?: JSONSchema;
  description?: string;
  ghlFieldMappings?: GhlFieldMapping[];
  assistantIds?: string[];
}

