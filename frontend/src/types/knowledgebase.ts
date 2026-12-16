/**
 * Knowledge Base Management Types
 * Comprehensive type definitions for knowledge base management across Retell AI and VAPI providers
 */

// Base knowledge base interface
export interface KnowledgeBase {
  id: string;
  name: string;
  provider: "retell" | "vapi";
  description?: string;
  fileIds: string[];
  texts?: { title: string; text: string }[]; // Retell only
  urls?: string[]; // Retell only
  linkedToAgents: string[];
  linkedToLLMs: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  // Retell runtime fields
  status?: string;
  sources?: Array<{
    source_id: string;
    type: "document" | "text" | "url";
    filename?: string;
    file_url?: string;
    file_size?: number;
    title?: string;
    url?: string;
    content_url?: string;
  }>;
  autoCrawlingPaths?: string[];
  enableAutoRefresh?: boolean;
  userModifiedTimestamp?: number;
  // VAPI specific fields
  functionName?: string;
  functionDescription?: string;
  knowledgeBases?: VAPIKnowledgeBaseItem[];
}

// VAPI specific knowledge base item
export interface VAPIKnowledgeBaseItem {
  name: string;
  description?: string;
  provider?: string; // default: "google"
  fileIds: string[];
}

// API Response types
export interface KnowledgeBasesListResponse {
  success: boolean;
  data: {
    knowledgeBases: KnowledgeBase[];
    count: number;
    selectedProvider: "retell" | "vapi";
  };
  message: string;
}

export interface KnowledgeBaseResponse {
  success: boolean;
  data: {
    knowledgeBase: KnowledgeBase;
  };
  message: string;
}

export interface KnowledgeBaseDeleteResponse {
  success: boolean;
  data: {
    removedFromAgents: number;
    affectedAgents: string[];
  };
  message: string;
}

// Create/Update request types
export interface CreateRetellKnowledgeBaseRequest {
  name: string;
  description?: string;
  fileIds?: string[];
  texts?: { title: string; text: string }[];
  urls?: string[];
}

export interface CreateVAPIKnowledgeBaseRequest {
  functionName?: string;
  functionDescription?: string;
  // Single KB
  name?: string;
  description?: string;
  fileIds?: string[];
  // Multiple KBs
  knowledgeBases?: VAPIKnowledgeBaseItem[];
}

export type CreateKnowledgeBaseRequest =
  | CreateRetellKnowledgeBaseRequest
  | CreateVAPIKnowledgeBaseRequest;

export interface UpdateKnowledgeBaseRequest {
  name?: string;
  description?: string;
  fileIds?: string[];
  texts?: { title: string; text: string }[];
  urls?: string[];
  functionName?: string;
  functionDescription?: string;
  knowledgeBases?: VAPIKnowledgeBaseItem[];
}

// Provider-specific configurations
export interface ProviderKBConfig {
  supportsFiles: boolean;
  supportsTexts: boolean;
  supportsUrls: boolean;
  supportsMultiple: boolean;
  requiresFunction: boolean;
}

export const PROVIDER_KB_CONFIGS: Record<"retell" | "vapi", ProviderKBConfig> =
  {
    retell: {
      supportsFiles: true,
      supportsTexts: true,
      supportsUrls: true,
      supportsMultiple: false,
      requiresFunction: false,
    },
    vapi: {
      supportsFiles: true,
      supportsTexts: false,
      supportsUrls: false,
      supportsMultiple: true,
      requiresFunction: true,
    },
  };

// Content source types
export type ContentSourceType = "files" | "texts" | "urls";

export interface ContentSource {
  type: ContentSourceType;
  label: string;
  description: string;
  supported: boolean;
}

// Validation utilities
export const validateKnowledgeBaseName = (name: string): boolean => {
  return name.trim().length >= 2 && name.trim().length <= 100;
};

export const validateUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

export const validateTextContent = (text: string): boolean => {
  return text.trim().length >= 10 && text.trim().length <= 10000;
};

export const validateTextTitle = (title: string): boolean => {
  return title.trim().length >= 1 && title.trim().length <= 100;
};

// Error types
export interface KnowledgeBaseError {
  code:
    | "BAD_REQUEST"
    | "NOT_FOUND"
    | "API_ERROR"
    | "FILE_NOT_FOUND"
    | "UNSUPPORTED_PROVIDER";
  message: string;
}

export const KB_ERROR_MESSAGES = {
  NAME_REQUIRED: "Knowledge base name is required",
  NAME_TOO_SHORT: "Name must be at least 2 characters long",
  NAME_TOO_LONG: "Name must be less than 100 characters",
  NO_CONTENT: "At least one content source (files, texts, or URLs) is required",
  INVALID_URL: "Please enter a valid URL",
  TEXT_TOO_SHORT: "Text content must be at least 10 characters",
  TEXT_TOO_LONG: "Text content must be less than 10,000 characters",
  FILES_NOT_FOUND: "Some files not found or access denied",
  MISSING_VAPI_FILE_IDS: "Some files do not have VAPI file IDs",
  UNSUPPORTED_PROVIDER: "Unsupported provider",
  KB_NOT_FOUND: "Knowledge base not found or access denied",
  CREATE_FAILED: "Failed to create knowledge base",
  UPDATE_FAILED: "Failed to update knowledge base",
  DELETE_FAILED: "Failed to delete knowledge base",
} as const;

// Form state types
export interface KnowledgeBaseFormData {
  name: string;
  description: string;
  fileIds: string[];
  texts: { title: string; text: string }[];
  urls: string[];
  functionName: string;
  functionDescription: string;
  knowledgeBases: VAPIKnowledgeBaseItem[];
}

export const getDefaultFormData = (): KnowledgeBaseFormData => ({
  name: "",
  description: "",
  fileIds: [],
  texts: [{ title: "", text: "" }],
  urls: [""],
  functionName: "",
  functionDescription: "",
  knowledgeBases: [
    { name: "", description: "", provider: "google", fileIds: [] },
  ],
});

// Helper functions
export const getContentSources = (
  provider: "retell" | "vapi"
): ContentSource[] => {
  const config = PROVIDER_KB_CONFIGS[provider];

  return [
    {
      type: "files",
      label: "Files",
      description: "Upload documents (PDF, TXT, MD, DOCX, DOC, CSV, JSON)",
      supported: config.supportsFiles,
    },
    {
      type: "texts",
      label: "Text Content",
      description: "Direct text input for quick content addition",
      supported: config.supportsTexts,
    },
    {
      type: "urls",
      label: "URLs",
      description: "Website URLs for content crawling and indexing",
      supported: config.supportsUrls,
    },
  ];
};

export const getKnowledgeBaseDisplayName = (kb: KnowledgeBase): string => {
  if (kb.provider === "vapi" && kb.functionName) {
    return `${kb.name || kb.functionName} (${kb.functionName})`;
  }
  return kb.name;
};

export const getContentSummary = (kb: KnowledgeBase): string => {
  const parts: string[] = [];

  if (kb.fileIds.length > 0) {
    parts.push(
      `${kb.fileIds.length} file${kb.fileIds.length === 1 ? "" : "s"}`
    );
  }

  if (kb.texts && kb.texts.length > 0) {
    parts.push(`${kb.texts.length} text${kb.texts.length === 1 ? "" : "s"}`);
  }

  if (kb.urls && kb.urls.length > 0) {
    parts.push(`${kb.urls.length} URL${kb.urls.length === 1 ? "" : "s"}`);
  }

  if (kb.knowledgeBases && kb.knowledgeBases.length > 0) {
    parts.push(
      `${kb.knowledgeBases.length} sub-KB${
        kb.knowledgeBases.length === 1 ? "" : "s"
      }`
    );
  }

  return parts.length > 0 ? parts.join(", ") : "No content";
};
