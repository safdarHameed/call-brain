/**
 * File Management Types
 * Comprehensive type definitions for file management across Retell AI and VAPI providers
 */

// Base file interface
export interface FileRecord {
  id: string;
  originalName: string;
  filename: string;
  size: number;
  mimetype: string;
  provider: 'retell' | 'vapi';
  externalFileId?: string; // VAPI only
  usedInKnowledgeBases: string[];
  isActive: boolean;
  isProcessed: boolean;
  processingError?: string | null;
  uploadedAt: string;
  lastUsed?: string;
  createdAt: string;
  updatedAt: string;
}

// API Response types
export interface FilesListResponse {
  success: boolean;
  data: {
    files: FileRecord[];
    count: number;
    selectedProvider: 'retell' | 'vapi';
  };
  message: string;
}

export interface FileResponse {
  success: boolean;
  data: {
    file: FileRecord;
  };
  message: string;
}

export interface FileUploadResponse {
  success: boolean;
  data: {
    file: FileRecord;
  };
  message: string;
}

export interface FileDeleteResponse {
  success: boolean;
  data: {};
  message: string;
}

// File upload types
export interface FileUploadData {
  file: File;
}

// File constraints
export const FILE_CONSTRAINTS = {
  MAX_SIZE: 10 * 1024 * 1024, // 10MB
  SUPPORTED_TYPES: [
    'application/pdf',
    'text/plain',
    'text/markdown',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'text/csv',
    'application/json'
  ],
  SUPPORTED_EXTENSIONS: ['.pdf', '.txt', '.md', '.docx', '.doc', '.csv', '.json']
} as const;

// File status enums
export const FILE_STATUS = {
  PROCESSING: 'processing',
  PROCESSED: 'processed',
  ERROR: 'error'
} as const;

// Provider-specific behavior types
export interface ProviderFileConfig {
  uploadProcess: 'immediate' | 'local';
  processing: 'automatic' | 'manual';
  storage: 'external' | 'local';
  hasExternalId: boolean;
}

export const PROVIDER_FILE_CONFIGS: Record<'retell' | 'vapi', ProviderFileConfig> = {
  vapi: {
    uploadProcess: 'immediate',
    processing: 'automatic',
    storage: 'external',
    hasExternalId: true
  },
  retell: {
    uploadProcess: 'local',
    processing: 'manual',
    storage: 'local',
    hasExternalId: false
  }
};

// File validation utilities
export const validateFileType = (file: File): boolean => {
  return FILE_CONSTRAINTS.SUPPORTED_TYPES.includes(file.type as any);
};

export const validateFileSize = (file: File): boolean => {
  return file.size <= FILE_CONSTRAINTS.MAX_SIZE;
};

export const getFileExtension = (filename: string): string => {
  return filename.toLowerCase().substring(filename.lastIndexOf('.'));
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Error types
export interface FileError {
  code: 'BAD_REQUEST' | 'NOT_FOUND' | 'API_ERROR' | 'FILE_TOO_LARGE' | 'UNSUPPORTED_TYPE' | 'FILE_IN_USE';
  message: string;
}

export const FILE_ERROR_MESSAGES = {
  NO_FILE: 'No file uploaded',
  FILE_TOO_LARGE: 'File size exceeds 10MB limit',
  UNSUPPORTED_TYPE: 'Unsupported file type. Supported: PDF, TXT, MD, DOCX, DOC, CSV, JSON',
  UPLOAD_FAILED: 'Failed to upload file',
  FILE_NOT_FOUND: 'File not found or access denied',
  FILE_IN_USE: 'File cannot be deleted as it is used in knowledge base(s). Remove it from knowledge bases first.',
  PROCESSING_ERROR: 'File processing failed'
} as const;