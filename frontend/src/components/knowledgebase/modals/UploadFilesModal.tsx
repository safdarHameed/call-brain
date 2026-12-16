"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FileText, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useFiles } from "@/hooks/api/useFiles";

// File type comes from useFiles hook shape

interface UploadFilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (fileIds: string[]) => void;
  isLoading?: boolean;
}

export function UploadFilesModal({
  isOpen,
  onClose,
  onSave,
  isLoading = false,
}: UploadFilesModalProps) {
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(
    new Set()
  );
  const { data: filesData, isLoading: filesLoading } = useFiles();
  const files = (filesData?.data?.files || []) as Array<{
    id: string;
    originalName: string;
    size: number;
    mimetype: string;
    isProcessed: boolean;
  }>;

  const isValidObjectId = (value: string) => /^[a-fA-F0-9]{24}$/.test(value);

  const handleFileToggle = (fileId: string) => {
    const newSelected = new Set(selectedFileIds);
    if (newSelected.has(fileId)) {
      newSelected.delete(fileId);
    } else {
      newSelected.add(fileId);
    }
    setSelectedFileIds(newSelected);
  };

  const handleSave = () => {
    const ids = Array.from(selectedFileIds).filter((id) => isValidObjectId(id));
    onSave(ids);
    setSelectedFileIds(new Set());
  };

  const handleClose = () => {
    setSelectedFileIds(new Set());
    onClose();
  };

  const getFileIcon = (mimetype: string) => {
    if (mimetype.includes("pdf"))
      return <FileText className="h-4 w-4 text-red-500" />;
    if (mimetype.includes("text"))
      return <FileText className="h-4 w-4 text-blue-500" />;
    if (mimetype.includes("word") || mimetype.includes("document"))
      return <FileText className="h-4 w-4 text-blue-600" />;
    return <FileText className="h-4 w-4 text-gray-500" />;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            Upload Files
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Select Files</Label>
            <p className="text-sm text-gray-600">
              Choose files to add to your knowledge base. File size should be
              less than 100MB.
            </p>
          </div>

          {filesLoading ? (
            <div className="text-center py-8 text-gray-500">
              Loading files...
            </div>
          ) : files.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Upload className="h-12 w-12 mx-auto mb-2 text-gray-400" />
              <p>No files available</p>
              <p className="text-sm">
                Upload files first to add them to knowledge bases
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {files.map((file) => (
                <div
                  key={file.id}
                  className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                    selectedFileIds.has(file.id)
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                  onClick={() => handleFileToggle(file.id)}
                >
                  <input
                    type="checkbox"
                    checked={selectedFileIds.has(file.id)}
                    onChange={() => handleFileToggle(file.id)}
                    className="rounded"
                  />
                  {getFileIcon(file.mimetype)}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{file.originalName}</p>
                    <p className="text-sm text-gray-600">
                      {formatFileSize(file.size)} •{" "}
                      {file.mimetype.split("/")[1]?.toUpperCase()}
                    </p>
                  </div>
                  {file.isProcessed ? (
                    <Badge variant="default" className="text-xs">
                      Processed
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs">
                      Processing
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={selectedFileIds.size === 0 || isLoading}
          >
            {isLoading
              ? "Adding..."
              : `Add ${selectedFileIds.size} File${
                  selectedFileIds.size === 1 ? "" : "s"
                }`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
