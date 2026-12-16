"use client";

import { useState } from "react";
import { useFiles, useDeleteFile, useAgencyInfo } from "@/hooks/api/useFiles";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import {
  FileRecord,
  formatFileSize,
  PROVIDER_FILE_CONFIGS,
} from "@/types/files";
import { PROVIDER_DISPLAY_NAMES } from "@/constants/providers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import {
  FileText,
  Trash2,
  AlertCircle,
  CheckCircle,
  Clock,
  Upload,
  Database,
  ExternalLink,
  Calendar,
  HardDrive,
  Search,
  Filter,
  MoreHorizontal,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { PlansSelectionDialog } from "../plans/PlansSelectionDialog";

interface FilesListProps {
  onUploadFile?: () => void;
}

export function FilesList({ onUploadFile }: FilesListProps) {
  const { data: filesData, isLoading, error } = useFiles();
  const { data: agencyData } = useAgencyInfo();
  const { data: clientSettingsData } = useClientSettings();
  const deleteFileMutation = useDeleteFile();
  const { success, error: showError } = useToastContext();

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<FileRecord | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Use client settings to get the client's own provider, fallback to agency info
  const selectedProvider = clientSettingsData?.data?.agency?.selectedProvider || (agencyData as any)?.data?.agency?.selectedProvider;
  const files = filesData?.data?.files || [];

  // Plans dialog state
  const [plansDialogOpen, setPlansDialogOpen] = useState(false);


  const handleBuyPlan = () => {
    setPlansDialogOpen(true);
  };

  // Subscription status for footer card
  const { data: subscriptionData, isLoading: subscriptionLoading } = useSubscriptionStatus();
  const subscription = subscriptionData?.subscription;

  // Sort files by upload date (most recent first) for recently modified
  const recentFiles = [...files]
    .sort(
      (a, b) =>
        new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
    )
    .slice(0, 3);

  // Filter files based on search query
  const filteredFiles = files.filter((file) =>
    file.originalName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDeleteClick = (file: FileRecord) => {
    setFileToDelete(file);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!fileToDelete) return;

    try {
      await deleteFileMutation.mutateAsync(fileToDelete.id);
      success(`File "${fileToDelete.originalName}" deleted successfully`);
      setDeleteDialogOpen(false);
      setFileToDelete(null);
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("delete"));
      showError(errorMessage);
    }
  };

  const getFileIcon = (mimetype: string, size: "sm" | "md" | "lg" = "md") => {
    const sizeClasses = {
      sm: "h-4 w-4",
      md: "h-5 w-5",
      lg: "h-8 w-8",
    };

    if (mimetype.includes("pdf"))
      return <FileText className={`${sizeClasses[size]} text-primary-500`} />;
    if (mimetype.includes("text"))
      return <FileText className={`${sizeClasses[size]} text-primary-500`} />;
    if (mimetype.includes("json"))
      return <FileText className={`${sizeClasses[size]} text-primary-500`} />;
    if (mimetype.includes("csv"))
      return <FileText className={`${sizeClasses[size]} text-primary-500`} />;
    if (mimetype.includes("word") || mimetype.includes("document"))
      return <FileText className={`${sizeClasses[size]} text-primary-500`} />;
    return <FileText className={`${sizeClasses[size]} text-gray-500`} />;
  };

  const getStatusIcon = (file: FileRecord) => {
    if (file.processingError)
      return <AlertCircle className="h-4 w-4 text-red-500" />;
    if (file.isProcessed)
      return <CheckCircle className="h-4 w-4 text-primary-500" />;
    return <Clock className="h-4 w-4 text-primary-500" />;
  };

  const getStatusText = (file: FileRecord) => {
    if (file.processingError) return "Error";
    if (file.isProcessed) return "Processed";
    return "Processing";
  };

  const getStatusColor = (file: FileRecord) => {
    if (file.processingError) return "destructive";
    if (file.isProcessed) return "default";
    return "secondary";
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {/* Recently Modified Skeleton */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Recently Uploaded
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg animate-pulse"
              >
                <div className="w-8 h-8 bg-gray-200 rounded"></div>
                <div className="flex-1">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* All Files Table Skeleton */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            All Files
          </h3>
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-4 p-4 bg-gray-50 rounded animate-pulse"
              >
                <div className="w-5 h-5 bg-gray-200 rounded"></div>
                <div className="flex-1 h-4 bg-gray-200 rounded"></div>
                <div className="w-20 h-4 bg-gray-200 rounded"></div>
                <div className="w-20 h-4 bg-gray-200 rounded"></div>
                <div className="w-16 h-4 bg-gray-200 rounded"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200">
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 text-red-600">
            <AlertCircle className="h-5 w-5" />
            <span>Failed to load files. Please try again.</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (files.length === 0) {
    return (
      <>
        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No files uploaded
              </h3>
              <p className="text-gray-600 mb-4">
                Upload your first file to create knowledge bases for your AI
                agents
              </p>

              {onUploadFile && (
                <Button onClick={subscription ? onUploadFile : handleBuyPlan}>
                  <Upload className="h-4 w-4 mr-2" />
                  Upload File
                </Button>
              )}

            </div>
          </CardContent>
        </Card>
        <PlansSelectionDialog
          open={plansDialogOpen}
          onOpenChange={setPlansDialogOpen}
        />
      </>
    );
  }

  return (
    <div className="space-y-8">
      {/* Recently Modified Section */}
      {recentFiles.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Recently Uploaded
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recentFiles.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-3 p-4 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer border border-gray-200"
              >
                <div className="flex-shrink-0">
                  {getFileIcon(file.mimetype, "lg")}
                </div>
                <div className="flex-1 min-w-0">
                  <h4
                    className="font-medium text-gray-900 truncate"
                    title={file.originalName}
                  >
                    {file.originalName}
                  </h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm text-gray-500">
                      {formatFileSize(file.size)}
                    </span>
                    <span className="text-sm text-gray-400">•</span>
                    <span className="text-sm text-gray-500">
                      {file.mimetype.split("/")[1]?.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getStatusIcon(file)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All Files Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">All Files</h3>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Search files..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-64"
              />
            </div>
            {/* <Button variant="outline" size="sm">
              <Filter className="h-4 w-4 mr-2" />
              Filter
            </Button> */}
          </div>
        </div>

        {/* Files Table */}
        <div className="bg-white rounded-lg border">
          {/* Table Header */}
          <div className="grid grid-cols-12 gap-4 p-4 border-b bg-gray-50 text-sm font-medium text-gray-700">
            <div className="col-span-6">File Name</div>
            <div className="col-span-3">Date Uploaded</div>
            {/* <div className="col-span-2">Last Updated</div> */}
            <div className="col-span-2">File Owner</div>
            <div className="col-span-1">Actions</div>
          </div>

          {/* Table Body */}
          <div className="divide-y">
            {filteredFiles.map((file) => (
              <div
                key={file.id}
                className="grid grid-cols-12 gap-4 p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="col-span-6 flex items-center gap-3">
                  {getFileIcon(file.mimetype)}
                  <div className="min-w-0">
                    <p
                      className="font-medium text-gray-900 truncate"
                      title={file.originalName}
                    >
                      {file.originalName}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-gray-500">
                        {formatFileSize(file.size)}
                      </span>
                      <span className="text-xs text-gray-400">•</span>
                      <span className="text-xs text-gray-500">
                        {file.mimetype.split("/")[1]?.toUpperCase()}
                      </span>
                      {file.usedInKnowledgeBases.length > 0 && (
                        <>
                          <span className="text-xs text-gray-400">•</span>
                          <span className="text-xs text-primary-600">
                            Used in {file.usedInKnowledgeBases.length} KB
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="col-span-3 flex items-center text-sm text-gray-600">
                  {formatDate(file.uploadedAt)}
                </div>
                {/* <div className="col-span-2 flex items-center text-sm text-gray-600">
                  {formatDate(file.updatedAt)}
                </div> */}
                <div className="col-span-2 flex items-center">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 bg-primary-100 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-primary-600">
                        {file.provider === "vapi" ? "A" : "V"}
                      </span>
                    </div>
                    <span className="text-sm text-gray-600 capitalize">
                      {
                        PROVIDER_DISPLAY_NAMES[
                        file.provider as keyof typeof PROVIDER_DISPLAY_NAMES
                        ]
                      }
                    </span>
                  </div>
                </div>
                <div className="col-span-1 flex items-center">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => handleDeleteClick(file)}
                        disabled={file.usedInKnowledgeBases.length > 0}
                        className="text-red-600"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        </div>

        {filteredFiles.length === 0 && searchQuery && (
          <div className="text-center py-8">
            <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No files found
            </h3>
            <p className="text-gray-600">
              No files match your search for "{searchQuery}"
            </p>
          </div>
        )}
      </div>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete File</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{fileToDelete?.originalName}"?
              This action cannot be undone.
              {fileToDelete && fileToDelete.usedInKnowledgeBases.length > 0 && (
                <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-amber-800">
                  <AlertCircle className="h-4 w-4 inline mr-1" />
                  This file is used in{" "}
                  {fileToDelete.usedInKnowledgeBases.length} knowledge base(s)
                  and cannot be deleted.
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={
                deleteFileMutation.isPending ||
                (fileToDelete?.usedInKnowledgeBases.length || 0) > 0
              }
            >
              {deleteFileMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
