// Logo upload response types
export interface LogoUploadResponse {
  success: boolean;
  data: {
    logo: string;
  };
  message: string;
}

export interface LogoUploadData {
  file: File;
}
