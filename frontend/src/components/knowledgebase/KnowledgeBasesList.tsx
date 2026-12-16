"use client";

import { useState } from "react";
import {
  useKnowledgeBases,
  useDeleteKnowledgeBase,
  useAgencyInfo,
} from "@/hooks/api/useKnowledgeBases";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import {
  KnowledgeBase,
  getKnowledgeBaseDisplayName,
  getContentSummary,
  PROVIDER_KB_CONFIGS,
} from "@/types/knowledgebase";
import { PROVIDER_DISPLAY_NAMES } from "@/constants/providers";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import {
  Database,
  Trash2,
  AlertCircle,
  CheckCircle,
  Clock,
  Plus,
  FileText,
  Link,
  MessageSquare,
  Users,
  Brain,
  Calendar,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface KnowledgeBasesListProps {
  onCreateKnowledgeBase?: () => void;
  onEditKnowledgeBase?: (kb: KnowledgeBase) => void;
}

export function KnowledgeBasesList({
  onCreateKnowledgeBase,
  onEditKnowledgeBase,
}: KnowledgeBasesListProps) {
  const { data: kbData, isLoading, error } = useKnowledgeBases();
  const { data: agencyData } = useAgencyInfo();
  const { data: clientSettingsData } = useClientSettings();
  const deleteKnowledgeBaseMutation = useDeleteKnowledgeBase();
  const { success, error: showError } = useToastContext();

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [kbToDelete, setKbToDelete] = useState<KnowledgeBase | null>(null);

  // Use client settings to get the client's own provider, fallback to agency info
  const selectedProvider = clientSettingsData?.data?.agency?.selectedProvider || (agencyData as any)?.data?.agency?.selectedProvider;
  const knowledgeBases = kbData?.data?.knowledgeBases || [];

  const handleDeleteClick = (kb: KnowledgeBase) => {
    setKbToDelete(kb);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!kbToDelete) return;

    try {
      const result = await deleteKnowledgeBaseMutation.mutateAsync(
        kbToDelete.id
      );
      success(`Knowledge base "${kbToDelete.name}" deleted successfully`);
      if (result.data.removedFromAgents > 0) {
        success(`Removed from ${result.data.removedFromAgents} agent(s)`);
      }
      setDeleteDialogOpen(false);
      setKbToDelete(null);
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("delete"));
      showError(errorMessage);
    }
  };

  const getStatusIcon = (kb: KnowledgeBase) => {
    if (!kb.isActive) return <AlertCircle className="h-4 w-4 text-red-500" />;
    return <CheckCircle className="h-4 w-4 text-green-500" />;
  };

  const getStatusText = (kb: KnowledgeBase) => {
    return kb.isActive ? "Active" : "Inactive";
  };

  const getStatusColor = (kb: KnowledgeBase) => {
    return kb.isActive ? "default" : "destructive";
  };

  const getContentIcons = (kb: KnowledgeBase) => {
    const icons = [];

    if (kb.fileIds.length > 0) {
      icons.push(
        <div
          key="files"
          className="flex items-center gap-1 text-xs text-gray-600"
        >
          <FileText className="h-3 w-3" />
          <span>{kb.fileIds.length}</span>
        </div>
      );
    }

    if (kb.texts && kb.texts.length > 0) {
      icons.push(
        <div
          key="texts"
          className="flex items-center gap-1 text-xs text-gray-600"
        >
          <MessageSquare className="h-3 w-3" />
          <span>{kb.texts.length}</span>
        </div>
      );
    }

    if (kb.urls && kb.urls.length > 0) {
      icons.push(
        <div
          key="urls"
          className="flex items-center gap-1 text-xs text-gray-600"
        >
          <Link className="h-3 w-3" />
          <span>{kb.urls.length}</span>
        </div>
      );
    }

    if (kb.knowledgeBases && kb.knowledgeBases.length > 0) {
      icons.push(
        <div
          key="kbs"
          className="flex items-center gap-1 text-xs text-gray-600"
        >
          <Database className="h-3 w-3" />
          <span>{kb.knowledgeBases.length}</span>
        </div>
      );
    }

    return icons;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardHeader>
              <div className="h-4 bg-gray-200 rounded w-1/3"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2"></div>
            </CardHeader>
            <CardContent>
              <div className="h-3 bg-gray-200 rounded w-full"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200">
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 text-red-600">
            <AlertCircle className="h-5 w-5" />
            <span>Failed to load knowledge bases. Please try again.</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (knowledgeBases.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="pt-6">
          <div className="text-center py-8">
            <Database className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No knowledge bases created
            </h3>
            <p className="text-gray-600 mb-4">
              Create your first knowledge base to provide context for your AI
              agents
            </p>
            {onCreateKnowledgeBase && (
              <Button onClick={onCreateKnowledgeBase}>
                <Plus className="h-4 w-4 mr-2" />
                Create Knowledge Base
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Knowledge bases grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {knowledgeBases.map((kb) => (
          <Card key={kb.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="min-w-0 flex-1">
                  <CardTitle
                    className="text-sm font-medium truncate"
                    title={getKnowledgeBaseDisplayName(kb)}
                  >
                    {getKnowledgeBaseDisplayName(kb)}
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    {kb.description || "No description"}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1 ml-2">
                  {getStatusIcon(kb)}
                  <Badge
                    variant={getStatusColor(kb) as any}
                    className="text-xs"
                  >
                    {getStatusText(kb)}
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-0 space-y-3">
              {/* Provider info */}
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <Database className="h-3 w-3" />
                <span>Provider: {PROVIDER_DISPLAY_NAMES[kb.provider as keyof typeof PROVIDER_DISPLAY_NAMES]}</span>
                {kb.functionName && (
                  <>
                    <Brain className="h-3 w-3" />
                    <span className="truncate" title={kb.functionName}>
                      {kb.functionName}
                    </span>
                  </>
                )}
              </div>

              {/* Content summary */}
              <div className="flex items-center gap-3 flex-wrap">
                {getContentIcons(kb)}
              </div>

              <div className="text-xs text-gray-600">
                {getContentSummary(kb)}
              </div>

              {/* Usage info */}
              {kb.linkedToAgents.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Users className="h-3 w-3" />
                  <span>Used by {kb.linkedToAgents.length} agent(s)</span>
                </div>
              )}

              {/* Creation date */}
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <Calendar className="h-3 w-3" />
                <span>
                  Created {new Date(kb.createdAt).toLocaleDateString()}
                </span>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                {onEditKnowledgeBase && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => onEditKnowledgeBase(kb)}
                  >
                    Edit
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteClick(kb)}
                  disabled={deleteKnowledgeBaseMutation.isPending}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Knowledge Base</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{kbToDelete?.name}"? This action
              cannot be undone.
              {kbToDelete && kbToDelete.linkedToAgents.length > 0 && (
                <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-amber-800">
                  <AlertCircle className="h-4 w-4 inline mr-1" />
                  This knowledge base is used by{" "}
                  {kbToDelete.linkedToAgents.length} agent(s) and will be
                  removed from them.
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
              disabled={deleteKnowledgeBaseMutation.isPending}
            >
              {deleteKnowledgeBaseMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
