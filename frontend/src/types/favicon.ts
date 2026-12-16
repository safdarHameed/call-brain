// Favicon upload response types
export interface FaviconUploadResponse {
  success: boolean;
  data: {
    favicon: string;
  };
  message: string;
}

export interface FaviconUploadData {
  file: File;
}
