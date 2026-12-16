"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useAgentKnowledgeBases,
  useAssignKnowledgeBase,
  useUnassignKnowledgeBase,
  useUpdateAgent,
} from "@/hooks/api/useAgents";
import { useKnowledgeBases } from "@/hooks/api/useKnowledgeBases";
import { useFunctions } from "@/hooks/api/useFunctions";
import { useToastContext } from "@/providers/ToastProvider";
import { Agent } from "@/types/agents";
import { KnowledgeBase } from "@/types/knowledgebase";
import { FunctionTool } from "@/types/functions";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import { PROVIDER_DISPLAY_NAMES } from "@/constants/providers";
import {
  Database,
  Zap,
  Loader2,
  AlertTriangle,
  CheckCircle,
  FileText,
  MessageSquare,
  Link,
  Users,
  Settings,
} from "lucide-react";

interface AssignResourcesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agent: Agent;
}

export function AssignResourcesDialog({
  open,
  onOpenChange,
  agent,
}: AssignResourcesDialogProps) {
  const { success, error: showError } = useToastContext();

  // Data hooks
  const { data: agentKBData } = useAgentKnowledgeBases(agent.id);
  const { data: allKBData } = useKnowledgeBases();
  const { data: functionsData } = useFunctions();

  // Mutation hooks
  const assignKBMutation = useAssignKnowledgeBase();
  const unassignKBMutation = useUnassignKnowledgeBase();
  const updateAgentMutation = useUpdateAgent();

  // State
  const [selectedKBIds, setSelectedKBIds] = useState<Set<string>>(new Set());
  const [selectedFunctionIds, setSelectedFunctionIds] = useState<Set<string>>(
    new Set()
  );
  const [activeTab, setActiveTab] = useState("knowledge-bases");

  // Get current assignments
  const currentKBIds =
    agentKBData?.data?.knowledgeBases?.map((kb) => kb.id) || [];
  const currentFunctionIds = agent.toolIds || [];
  const allKBs = allKBData?.data?.knowledgeBases || [];
  const allFunctions = functionsData?.data?.tools || [];

  // Initialize selected items when dialog opens
  useEffect(() => {
    if (open) {
      setSelectedKBIds(new Set(currentKBIds));
      setSelectedFunctionIds(new Set(currentFunctionIds));
    }
  }, [open, agent.id]); // Only depend on open and agent.id to avoid infinite loops

  const handleKBToggle = (kbId: string) => {
    const newSelected = new Set(selectedKBIds);
    if (newSelected.has(kbId)) {
      newSelected.delete(kbId);
    } else {
      newSelected.add(kbId);
    }
    setSelectedKBIds(newSelected);
  };

  const handleFunctionToggle = (functionId: string) => {
    const newSelected = new Set(selectedFunctionIds);
    if (newSelected.has(functionId)) {
      newSelected.delete(functionId);
    } else {
      newSelected.add(functionId);
    }
    setSelectedFunctionIds(newSelected);
  };

  const handleSaveAssignments = async () => {
    try {
      // Handle knowledge base assignments
      const currentKBSet = new Set(currentKBIds);
      const selectedKBSet = new Set(selectedKBIds);

      // Find KBs to assign (in selected but not in current)
      const kbsToAssign = Array.from(selectedKBSet).filter(
        (id) => !currentKBSet.has(id)
      );

      // Find KBs to unassign (in current but not in selected)
      const kbsToUnassign = Array.from(currentKBSet).filter(
        (id) => !selectedKBSet.has(id)
      );

      // Assign new knowledge bases
      for (const kbId of kbsToAssign) {
        await assignKBMutation.mutateAsync({
          agentId: agent.id,
          knowledgeBaseId: kbId,
        });
      }

      // Unassign removed knowledge bases
      for (const kbId of kbsToUnassign) {
        await unassignKBMutation.mutateAsync({
          agentId: agent.id,
          knowledgeBaseId: kbId,
        });
      }

      // Handle function assignments (via agent update)
      const currentFunctionSet = new Set(currentFunctionIds);
      const selectedFunctionSet = new Set(selectedFunctionIds);

      if (!areSetsEqual(currentFunctionSet, selectedFunctionSet)) {
        await updateAgentMutation.mutateAsync({
          agentId: agent.id,
          data: { toolIds: Array.from(selectedFunctionIds) },
        });
      }

      // Show success message with details
      const kbChanges = kbsToAssign.length + kbsToUnassign.length;
      const funcChanges = !areSetsEqual(currentFunctionSet, selectedFunctionSet)
        ? 1
        : 0;
      const totalChanges = kbChanges + funcChanges;

      if (totalChanges > 0) {
        success(`Successfully updated ${totalChanges} resource assignment(s)`);
      } else {
        success("No changes to save");
      }

      onOpenChange(false);
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to update assignments");
      showError(errorMessage);
    }
  };

  const areSetsEqual = (set1: Set<string>, set2: Set<string>): boolean => {
    return (
      set1.size === set2.size &&
      Array.from(set1).every((item) => set2.has(item))
    );
  };

  const getKBContentSummary = (kb: KnowledgeBase): string => {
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

    return parts.length > 0 ? parts.join(", ") : "No content";
  };

  const getKBContentIcons = (kb: KnowledgeBase) => {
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

    return icons;
  };

  const isLoading =
    assignKBMutation.isPending ||
    unassignKBMutation.isPending ||
    updateAgentMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Assign Resources to {agent.name}
          </DialogTitle>
          <DialogDescription>
            Assign knowledge bases and functions to give your agent access to
            external data and capabilities.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="knowledge-bases">Knowledge Bases</TabsTrigger>
            <TabsTrigger value="functions">Functions</TabsTrigger>
          </TabsList>

          <TabsContent value="knowledge-bases" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Knowledge Bases
                </CardTitle>
                <CardDescription>
                  Select knowledge bases that this agent can query during
                  conversations. Currently assigned: {currentKBIds.length}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {allKBs.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Database className="h-12 w-12 mx-auto mb-2 text-gray-400" />
                    <p>No knowledge bases available</p>
                    <p className="text-sm">
                      Create knowledge bases first to assign them to agents
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {allKBs.map((kb) => (
                      <div
                        key={kb.id}
                        className={`
                          flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors
                          ${
                            selectedKBIds.has(kb.id)
                              ? "border-blue-500 bg-blue-50"
                              : "border-gray-200 hover:border-gray-300"
                          }
                        `}
                        onClick={() => handleKBToggle(kb.id)}
                      >
                        <Checkbox
                          checked={selectedKBIds.has(kb.id)}
                          onChange={(checked) => handleKBToggle(kb.id)}
                          className="mt-1"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium">{kb.name}</h4>
                            <Badge variant="outline" className="text-xs">
                              {
                                PROVIDER_DISPLAY_NAMES[
                                  kb.provider as keyof typeof PROVIDER_DISPLAY_NAMES
                                ]
                              }
                            </Badge>
                            {kb.isActive ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-red-500" />
                            )}
                          </div>
                          {kb.description && (
                            <p className="text-sm text-gray-600 mb-2">
                              {kb.description}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mb-2">
                            {getKBContentIcons(kb)}
                          </div>
                          <p className="text-xs text-gray-500">
                            {getKBContentSummary(kb)}
                          </p>
                          {kb.linkedToAgents.length > 0 && (
                            <div className="flex items-center gap-1 mt-1 text-xs text-gray-500">
                              <Users className="h-3 w-3" />
                              <span>
                                Used by {kb.linkedToAgents.length} agent(s)
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="functions" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Functions
                </CardTitle>
                <CardDescription>
                  Select function tools that this agent can call during
                  conversations. Currently assigned: {currentFunctionIds.length}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {allFunctions.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Zap className="h-12 w-12 mx-auto mb-2 text-gray-400" />
                    <p>No functions available</p>
                    <p className="text-sm">
                      Create function tools first to assign them to agents
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {allFunctions.map((func) => (
                      <div
                        key={func.id}
                        className={`
                          flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors
                          ${
                            selectedFunctionIds.has(func.id)
                              ? "border-blue-500 bg-blue-50"
                              : "border-gray-200 hover:border-gray-300"
                          }
                        `}
                        onClick={() => handleFunctionToggle(func.id)}
                      >
                        <Checkbox
                          checked={selectedFunctionIds.has(func.id)}
                          onChange={(checked) => handleFunctionToggle(func.id)}
                          className="mt-1"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium">{func.name}</h4>
                            <Badge variant="outline" className="text-xs">
                              {func.provider
                                ? PROVIDER_DISPLAY_NAMES[
                                    func.provider as keyof typeof PROVIDER_DISPLAY_NAMES
                                  ]
                                : "FUNCTION"}
                            </Badge>
                            {func.isActive ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-red-500" />
                            )}
                          </div>
                          {func.description && (
                            <p className="text-sm text-gray-600 mb-2">
                              {func.description}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mb-2 text-xs text-gray-500">
                            <span>Type: {func.type || "Custom"}</span>
                            {func.parameters &&
                              Object.keys(func.parameters).length > 0 && (
                                <span>
                                  {Object.keys(func.parameters).length}{" "}
                                  parameter(s)
                                </span>
                              )}
                          </div>
                          {func.url && (
                            <p className="text-xs text-gray-500 truncate">
                              URL: {func.url}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSaveAssignments} disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save Assignments
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
