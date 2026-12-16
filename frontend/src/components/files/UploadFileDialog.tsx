"use client";

import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useUploadFile, useAgencyInfo } from "@/hooks/api/useFiles";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { useToastContext } from "@/providers/ToastProvider";
import {
  FILE_CONSTRAINTS,
  validateFileType,
  validateFileSize,
  formatFileSize,
  FILE_ERROR_MESSAGES,
  PROVIDER_FILE_CONFIGS,
} from "@/types/files";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import {
  Upload,
  FileText,
  AlertTriangle,
  CheckCircle,
  X,
  Loader2,
  Info,
  Database,
} from "lucide-react";

interface UploadFileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UploadFileDialog({
  open,
  onOpenChange,
}: UploadFileDialogProps) {
  const { data: agencyData } = useAgencyInfo();
  const { data: clientSettingsData } = useClientSettings();
  const uploadFileMutation = useUploadFile();
  const { success, error: showError } = useToastContext();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Use client settings to get the client's own provider, fallback to agency info
  const selectedProvider = clientSettingsData?.data?.agency?.selectedProvider || (agencyData as any)?.data?.agency?.selectedProvider;
  const canUseAI = (agencyData as any)?.data?.agency?.canUseAI;
  const providerConfig = selectedProvider
    ? PROVIDER_FILE_CONFIGS[selectedProvider as "retell" | "vapi"]
    : null;

  const validateFile = (file: File): string | null => {
    if (!validateFileSize(file)) {
      return FILE_ERROR_MESSAGES.FILE_TOO_LARGE;
    }
    if (!validateFileType(file)) {
      return FILE_ERROR_MESSAGES.UNSUPPORTED_TYPE;
    }
    return null;
  };

  const handleFileSelect = (file: File) => {
    const error = validateFile(file);
    if (error) {
      setValidationError(error);
      setSelectedFile(null);
    } else {
      setValidationError(null);
      setSelectedFile(file);
    }
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  }, []);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !canUseAI) return;

    try {
      await uploadFileMutation.mutateAsync({ file: selectedFile });
      success(`File "${selectedFile.name}" uploaded successfully`);
      setSelectedFile(null);
      setValidationError(null);
      onOpenChange(false);
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("create"));
      showError(errorMessage);
    }
  };

  const handleClose = () => {
    setSelectedFile(null);
    setValidationError(null);
    setDragActive(false);
    onOpenChange(false);
  };

  const getFileIcon = (file: File) => {
    if (file.type.includes("pdf"))
      return <FileText className="h-8 w-8 text-primary-500" />;
    if (file.type.includes("text"))
      return <FileText className="h-8 w-8 text-primary-500" />;
    if (file.type.includes("json"))
      return <FileText className="h-8 w-8 text-primary-500" />;
    if (file.type.includes("csv"))
      return <FileText className="h-8 w-8 text-primary-500" />;
    if (file.type.includes("word") || file.type.includes("document"))
      return <FileText className="h-8 w-8 text-primary-500" />;
    return <FileText className="h-8 w-8 text-gray-500" />;
  };

  if (!canUseAI) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Agency Not Configured
            </DialogTitle>
            <DialogDescription>
              Your agency is not configured to use AI providers. Please contact
              your agency administrator to set up AI provider access.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Upload File
          </DialogTitle>
          <DialogDescription>
            Upload a file to create knowledge bases for your AI agents
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* File upload area */}
          <div
            className={`
              relative border-2 border-dashed rounded-lg p-8 text-center transition-colors
              ${
                dragActive
                  ? "border-primary-400 bg-primary-50"
                  : "border-gray-300"
              }
              ${validationError ? "border-red-300 bg-red-50" : ""}
              ${
                selectedFile && !validationError
                  ? "border-primary-300 bg-primary-50"
                  : ""
              }
            `}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <input
              type="file"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              onChange={handleFileInputChange}
              accept={FILE_CONSTRAINTS.SUPPORTED_EXTENSIONS.join(",")}
            />

            {selectedFile && !validationError ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-3">
                  {getFileIcon(selectedFile)}
                  <div className="text-left">
                    <p className="font-medium text-gray-900">
                      {selectedFile.name}
                    </p>
                    <p className="text-sm text-gray-600">
                      {formatFileSize(selectedFile.size)} •{" "}
                      {selectedFile.type.split("/")[1]?.toUpperCase()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      setValidationError(null);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex items-center justify-center gap-2 text-primary-600">
                  <CheckCircle className="h-4 w-4" />
                  <span className="text-sm">File ready for upload</span>
                </div>
              </div>
            ) : validationError ? (
              <div className="space-y-4">
                <AlertTriangle className="h-12 w-12 text-red-500 mx-auto" />
                <div>
                  <p className="text-red-600 font-medium">Upload Error</p>
                  <p className="text-sm text-red-600 mt-1">{validationError}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Upload className="h-12 w-12 text-gray-400 mx-auto" />
                <div>
                  <p className="text-lg font-medium text-gray-900">
                    {dragActive
                      ? "Drop file here"
                      : "Choose a file or drag it here"}
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    Maximum file size:{" "}
                    {formatFileSize(FILE_CONSTRAINTS.MAX_SIZE)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Supported file types */}
          <div className="text-center">
            <p className="text-sm text-gray-600 mb-2">Supported file types:</p>
            <div className="flex flex-wrap justify-center gap-2">
              {FILE_CONSTRAINTS.SUPPORTED_EXTENSIONS.map((ext) => (
                <Badge key={ext} variant="outline" className="text-xs">
                  {ext.toUpperCase()}
                </Badge>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={
                !selectedFile ||
                !!validationError ||
                uploadFileMutation.isPending
              }
            >
              {uploadFileMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Upload File
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
