"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  Plus,
  Loader2,
  GitMerge,
  Save,
  Trash2,
  Settings,
  Info,
  Database,
  FileText,
  MessageSquare,
  Link,
} from "lucide-react";
import {
  useKnowledgeBases,
  useKnowledgeBase,
  useDeleteKnowledgeBase,
  useCreateKnowledgeBase,
  useUpdateKnowledgeBase,
  useAddKnowledgeBaseSources,
  useDeleteKnowledgeBaseSource,
  useAgencyInfo,
} from "@/hooks/api/useKnowledgeBases";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import {
  KnowledgeBase,
  CreateKnowledgeBaseRequest,
  UpdateKnowledgeBaseRequest,
  PROVIDER_KB_CONFIGS,
  getContentSources,
} from "@/types/knowledgebase";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useKnowledgeBaseForm } from "@/hooks/useKnowledgeBaseForm";
import { BasicKnowledgeBaseForm } from "./forms/BasicKnowledgeBaseForm";
import { ContentSourcesForm } from "./forms/ContentSourcesForm";
import { VAPISettingsForm } from "./forms/VAPISettingsForm";
import { SourcesDisplay } from "./SourcesDisplay";
import { AddTextModal } from "./modals/AddTextModal";
import { AddWebPageModal } from "./modals/AddWebPageModal";
import { UploadFilesModal } from "./modals/UploadFilesModal";
import { PROVIDER_DISPLAY_NAMES } from "@/constants/providers";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { PlansSelectionDialog } from "../plans/PlansSelectionDialog";

export function KnowledgeBasePageLayout() {
  const { data: kbData, isLoading: kbLoading } = useKnowledgeBases();
  const { data: agencyData } = useAgencyInfo();
  const { data: clientSettingsData } = useClientSettings();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKbId, setSelectedKbId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [currentFormData, setCurrentFormData] = useState<any>(null);

  const knowledgeBases = kbData?.data.knowledgeBases || [];
  // Use client settings to get the client's own provider, fallback to agency info
  const selectedProvider = clientSettingsData?.data?.agency?.selectedProvider || (agencyData as any)?.data?.agency?.selectedProvider;

  const filteredKbs = knowledgeBases.filter(
    (kb) =>
      kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (kb.description &&
        kb.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const selectedKb: KnowledgeBase | null =
    (selectedKbId
      ? knowledgeBases.find((kb) => kb.id === selectedKbId)
      : null) || null;



  useEffect(() => {
    if (!selectedKbId && !isCreatingNew && filteredKbs.length > 0) {
      setSelectedKbId(filteredKbs[0].id);
    }
  }, [filteredKbs, selectedKbId, isCreatingNew]);

  // Plans dialog state
  const [plansDialogOpen, setPlansDialogOpen] = useState(false);


  const handleBuyPlan = () => {
    setPlansDialogOpen(true);
  };

  // Subscription status for footer card
  const { data: subscriptionData, isLoading: subscriptionLoading } = useSubscriptionStatus();
  const subscription = subscriptionData?.subscription;

  const handleCreateNew = () => {
    setIsCreatingNew(true);
    setSelectedKbId(null);
    setCurrentFormData(null);
  };

  const handleSelectKb = (kbId: string) => {
    setSelectedKbId(kbId);
    setIsCreatingNew(false);
    setCurrentFormData(null);
  };

  const handleCancelCreate = () => {
    setIsCreatingNew(false);
    setCurrentFormData(null);
    if (filteredKbs.length > 0) {
      setSelectedKbId(filteredKbs[0].id);
    }
  };

  const handleKbCreated = (newKb: KnowledgeBase) => {
    setIsCreatingNew(false);
    setSelectedKbId(newKb.id);
    setCurrentFormData(null);
  };

  const handleKbUpdated = (updatedKb: KnowledgeBase) => {
    // Handled by react-query
  };

  const handleKbDeleted = () => {
    setSelectedKbId(null);
  };

  const handleFormDataChange = (formData: any) => {
    setCurrentFormData(formData);
  };

  if (kbLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
          <span className="text-lg text-gray-600">
            Loading knowledge bases...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gray-50 border border-white/20">
      {/* Left Sidebar */}
      <div className="w-80 border-r border-gray-200 flex flex-col bg-white">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Knowledge Bases
            </h2>
            <Button size="sm" onClick={subscription ? handleCreateNew : handleBuyPlan}>
              <Plus className="h-4 w-4 mr-1" />
              New
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredKbs.length === 0 && !isCreatingNew ? (
            <div className="p-6 text-center">
              <Database className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">No knowledge bases found</p>
              <Button onClick={subscription ? handleCreateNew : handleBuyPlan} size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Create Your First KB
              </Button>
            </div>
          ) : (
            <div className="p-2">
              {isCreatingNew && (
                <div className="p-3 mb-2 bg-primary-50 border-2 border-primary-200 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-primary-600" />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-primary-900 truncate">
                        {currentFormData?.name || "New Knowledge Base"}
                      </div>
                      <div className="text-xs text-primary-600 truncate">
                        Configure your knowledge base
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {filteredKbs.map((kb) => (
                <div
                  key={kb.id}
                  className={`p-3 mb-2 rounded-lg cursor-pointer transition-colors ${selectedKbId === kb.id && !isCreatingNew
                    ? "bg-primary-50 border-2 border-primary-200"
                    : "hover:bg-gray-50 border-2 border-transparent"
                    }`}
                  onClick={() => handleSelectKb(kb.id)}
                >
                  <div className="flex items-center gap-2">
                    <Database
                      className={`h-4 w-4 ${selectedKbId === kb.id && !isCreatingNew
                        ? "text-primary-600"
                        : "text-gray-600"
                        }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-900 truncate">
                        {kb.name}
                      </div>
                      <div className="text-xs text-gray-500 truncate">
                        {kb.description}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <PlansSelectionDialog
        open={plansDialogOpen}
        onOpenChange={setPlansDialogOpen}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {selectedKb || isCreatingNew ? (
          <KnowledgeBaseDetailsPanel
            kb={selectedKb}
            isCreatingNew={isCreatingNew}
            onCancelCreate={handleCancelCreate}
            onKbCreated={handleKbCreated}
            onKbUpdated={handleKbUpdated}
            onKbDeleted={handleKbDeleted}
            onFormDataChange={handleFormDataChange}
            selectedProvider={selectedProvider}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <Database className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Select a knowledge base
              </h3>
              <p className="text-gray-600 mb-4">
                Choose a KB from the sidebar or create a new one
              </p>
              <Button onClick={subscription ? handleCreateNew : handleBuyPlan}>
                <Plus className="h-4 w-4 mr-2" />
                Create New KB
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface KnowledgeBaseDetailsPanelProps {
  kb: KnowledgeBase | null;
  isCreatingNew: boolean;
  onCancelCreate: () => void;
  onKbCreated: (kb: KnowledgeBase) => void;
  onKbUpdated: (kb: KnowledgeBase) => void;
  onKbDeleted: () => void;
  onFormDataChange?: (formData: any) => void;
  selectedProvider: "vapi" | "retell" | undefined;
}

function KnowledgeBaseDetailsPanel({
  kb,
  isCreatingNew,
  onCancelCreate,
  onKbCreated,
  onKbUpdated,
  onKbDeleted,
  onFormDataChange,
  selectedProvider,
}: KnowledgeBaseDetailsPanelProps) {
  const createKbMutation = useCreateKnowledgeBase();
  const updateKbMutation = useUpdateKnowledgeBase();
  const deleteKbMutation = useDeleteKnowledgeBase();
  const addSourcesMutation = useAddKnowledgeBaseSources();
  const deleteSourceMutation = useDeleteKnowledgeBaseSource();
  const { success, error: showError } = useToastContext();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isAddTextModalOpen, setIsAddTextModalOpen] = useState(false);
  const [isAddWebPageModalOpen, setIsAddWebPageModalOpen] = useState(false);
  const [isUploadFilesModalOpen, setIsUploadFilesModalOpen] = useState(false);

  // Local state for pending source changes
  const [pendingSources, setPendingSources] = useState<
    Array<{
      id: string;
      type: "document" | "text" | "url";
      filename?: string;
      title?: string;
      url?: string;
      content?: string;
      isPending: boolean;
    }>
  >([]);
  const [pendingDeletions, setPendingDeletions] = useState<Set<string>>(
    new Set()
  );
  // Fetch live KB details by id when editing existing
  const {
    data: kbDetailData,
    isFetching: isDetailFetching,
    refetch: refetchKbDetail,
  } = useKnowledgeBase(kb?.id || "");
  const liveKb: KnowledgeBase | null =
    (!isCreatingNew && (kbDetailData as any)?.data?.knowledgeBase) ||
    kb ||
    null;

  // Combine existing sources with pending sources for display
  const displaySources = [
    ...(liveKb?.sources || []).filter(
      (source) => !pendingDeletions.has(source.source_id)
    ),
    ...pendingSources.map((source) => ({
      source_id: source.id,
      type: source.type,
      filename: source.filename,
      title: source.title,
      url: source.url,
      isPending: true,
    })),
  ];

  const [activeSection, setActiveSection] = useState("basic");
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const {
    formData,
    updateFormField,
    addTextContent,
    removeTextContent,
    updateTextContent,
    addUrl,
    removeUrl,
    updateUrl,
    addVAPIKnowledgeBase,
    removeVAPIKnowledgeBase,
    updateVAPIKnowledgeBase,
    updateSelectedFiles,
    updateVAPIKBFiles,
    validation: baseValidation,
    getFinalFormData,
  } = useKnowledgeBaseForm({
    editingKnowledgeBase: liveKb || undefined,
    selectedProvider: selectedProvider || "retell",
    open: true,
  });

  // Enhanced validation that includes pending sources for Retell
  const validation = useMemo(() => {
    if (selectedProvider === "retell" && isCreatingNew) {
      // Check if we have any pending sources
      const hasPendingSources = pendingSources.length > 0;

      if (!hasPendingSources && baseValidation.errors.content) {
        // Keep the content validation error if no pending sources
        return baseValidation;
      } else if (hasPendingSources && baseValidation.errors.content) {
        // Remove content validation error if we have pending sources
        const { content, ...errorsWithoutContent } = baseValidation.errors;
        return {
          errors: errorsWithoutContent,
          isValid: Object.keys(errorsWithoutContent).length === 0,
        };
      }
    }
    return baseValidation;
  }, [baseValidation, selectedProvider, isCreatingNew, pendingSources.length]);

  const providerConfig = selectedProvider
    ? PROVIDER_KB_CONFIGS[selectedProvider]
    : null;
  const contentSources = selectedProvider
    ? getContentSources(selectedProvider)
    : [];

  const navigationItems = [{ id: "basic", label: "Basic Info", icon: Info }];

  // For Retell, show sources instead of content form
  if (selectedProvider === "retell") {
    navigationItems.push({
      id: "sources",
      label: "Sources",
      icon: FileText,
    });
  } else {
    navigationItems.push({
      id: "content",
      label: "Content",
      icon: FileText,
    });
  }

  if (selectedProvider === "vapi") {
    navigationItems.push({
      id: "vapi",
      label: "AI Configuration",
      icon: Settings,
    });
  }

  const kbName =
    formData.name ||
    (formData as any).functionName ||
    (isCreatingNew ? "New Knowledge Base" : "Unknown Knowledge Base");

  const kbId = isCreatingNew ? "Creating..." : liveKb?.id || "N/A";

  const isLoading =
    createKbMutation.isPending ||
    updateKbMutation.isPending ||
    deleteKbMutation.isPending ||
    addSourcesMutation.isPending ||
    deleteSourceMutation.isPending;

  useEffect(() => {
    // Reset any pending UI-only changes when switching KBs or starting a new one
    setPendingSources([]);
    setPendingDeletions(new Set());
  }, [kb?.id, isCreatingNew]);

  useEffect(() => {
    if (onFormDataChange) {
      onFormDataChange(formData);
    }
  }, [formData, onFormDataChange]);

  const observerCallback = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveSection(entry.target.id);
        }
      });
    },
    []
  );

  useEffect(() => {
    const observer = new IntersectionObserver(observerCallback, {
      root: scrollContainerRef.current,
      rootMargin: "-40% 0px -60% 0px",
      threshold: 0,
    });

    const currentRefs = sectionRefs.current;
    Object.values(currentRefs).forEach((ref) => {
      if (ref) observer.observe(ref);
    });

    return () => {
      Object.values(currentRefs).forEach((ref) => {
        if (ref) observer.unobserve(ref);
      });
    };
  }, [observerCallback]);

  const handleSubmit = async () => {
    if (!validation.isValid) {
      showError("Please fix the validation errors before submitting");
      return;
    }

    if (isCreatingNew) {
      // Handle creation
      try {
        const finalData = getFinalFormData();

        // For Retell, include pending sources in the creation request
        if (selectedProvider === "retell" && pendingSources.length > 0) {
          const texts = pendingSources
            .filter((s) => s.type === "text")
            .map((s) => ({
              title: s.title || "",
              text: s.content || "",
            }));
          const urls = pendingSources
            .filter((s) => s.type === "url")
            .map((s) => s.url || "");
          const fileIds = pendingSources
            .filter((s) => s.type === "document")
            .map((s) => s.id || "");

          // Add pending sources to the creation data
          (finalData as any).texts = texts.length > 0 ? texts : undefined;
          (finalData as any).urls = urls.length > 0 ? urls : undefined;
          (finalData as any).fileIds = fileIds.length > 0 ? fileIds : undefined;
        }

        const newKb = await createKbMutation.mutateAsync(
          finalData as CreateKnowledgeBaseRequest
        );
        success(`Knowledge base "${kbName}" created successfully.`);
        onKbCreated(newKb.data.knowledgeBase);
      } catch (err: any) {
        console.log(err);
        
        const errorMessage = handleApiError(err, getErrorMessage("create"));
        showError(errorMessage);
      }
    } else if (liveKb && selectedProvider === "retell") {
      // Handle Retell KB updates with pending source changes
      try {
        // Process pending source changes
        const hasPendingChanges =
          pendingSources.length > 0 || pendingDeletions.size > 0;

        if (hasPendingChanges) {
          // Process deletions first
          // Do not allow deleting to zero sources
          const existingCount = (liveKb.sources || []).length;
          const deletionsRequested = pendingDeletions.size;
          if (
            existingCount - deletionsRequested <= 0 &&
            pendingSources.length === 0
          ) {
            showError("A knowledge base must have at least one source.");
            return;
          }

          for (const sourceId of pendingDeletions) {
            await deleteSourceMutation.mutateAsync({
              kbId: liveKb.id,
              sourceId: sourceId,
            });
          }

          // Process additions
          if (pendingSources.length > 0) {
            const texts = pendingSources
              .filter((s) => s.type === "text")
              .map((s) => ({
                title: s.title || "",
                text: s.content || "",
              }));
            const urls = pendingSources
              .filter((s) => s.type === "url")
              .map((s) => s.url || "");
            const fileIds = pendingSources
              .filter((s) => s.type === "document")
              .map((s) => s.id || "");

            await addSourcesMutation.mutateAsync({
              kbId: liveKb.id,
              data: {
                texts: texts.length > 0 ? texts : undefined,
                urls: urls.length > 0 ? urls : undefined,
                fileIds: fileIds.length > 0 ? fileIds : undefined,
              },
            });
          }

          // Clear pending changes
          setPendingSources([]);
          setPendingDeletions(new Set());

          success(`Knowledge base "${kbName}" updated successfully.`);
          onKbUpdated(liveKb);
        } else {
          // No source changes, just update basic info
          const finalData = getFinalFormData();
          const updatedKb = await updateKbMutation.mutateAsync({
            kbId: liveKb.id,
            data: finalData as UpdateKnowledgeBaseRequest,
          });
          success(`Knowledge base "${kbName}" updated successfully.`);
          onKbUpdated(updatedKb.data.knowledgeBase);
        }
      } catch (err: any) {
        const errorMessage = handleApiError(err, getErrorMessage("update"));
        showError(errorMessage);
      }
    } else if (kb) {
      // Handle VAPI KB updates
      try {
        const finalData = getFinalFormData();
        const updatedKb = await updateKbMutation.mutateAsync({
          kbId: kb.id,
          data: finalData as UpdateKnowledgeBaseRequest,
        });
        success(`Knowledge base "${kbName}" updated successfully.`);
        onKbUpdated(updatedKb.data.knowledgeBase);
      } catch (err: any) {
        const errorMessage = handleApiError(err, getErrorMessage("update"));
        showError(errorMessage);
      }
    }
  };

  const handleDelete = async () => {
    if (!kb) return;
    try {
      await deleteKbMutation.mutateAsync(kb.id);
      success(`Knowledge base "${kb.name}" deleted successfully.`);
      onKbDeleted();
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("delete"));
      showError(errorMessage);
    } finally {
      setIsDeleteDialogOpen(false);
    }
  };

  const handleNavClick = (id: string) => {
    sectionRefs.current[id]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <>
      <div className="bg-white border-b border-gray-200">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{kbName}</h1>
              <div className="flex items-center gap-4">
                <p className="text-sm text-gray-500">ID: {kbId}</p>
                {liveKb?.status && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">Status:</span>
                    <span
                      className={`text-sm font-medium px-2 py-1 rounded-full ${liveKb.status === "complete"
                        ? "bg-green-100 text-green-800"
                        : liveKb.status === "in_progress"
                          ? "bg-yellow-100 text-yellow-800"
                          : "bg-gray-100 text-gray-800"
                        }`}
                    >
                      {liveKb.status}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isCreatingNew ? (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onCancelCreate}
                    disabled={isLoading}
                  >
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleSubmit} disabled={isLoading}>
                    {isLoading && (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    )}
                    Create
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {selectedProvider === "retell" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => refetchKbDetail()}
                      disabled={isDetailFetching}
                    >
                      {isDetailFetching ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : null}
                      Refresh
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setIsDeleteDialogOpen(true)}
                    disabled={isLoading}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                  <Button size="sm" onClick={handleSubmit} disabled={isLoading}>
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Update
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="px-6">
          <div className="flex items-center gap-4">
            {navigationItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`flex items-center gap-2 py-3 border-b-2 transition-all duration-200 ease-in-out ${activeSection === item.id
                  ? "border-primary-500 text-primary-700"
                  : "border-transparent text-gray-500 hover:text-gray-900"
                  }`}
              >
                <item.icon
                  className={`h-4 w-4 transition-colors duration-200 ${activeSection === item.id
                    ? "text-primary-500"
                    : "text-gray-500"
                    }`}
                />
                <span className="text-sm font-medium">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-6 space-y-6"
      >
        <section
          id="basic"
          ref={(el) => {
            if (el) sectionRefs.current["basic"] = el;
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>
                Set up the basic details for your knowledge base.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BasicKnowledgeBaseForm
                formData={formData}
                selectedProvider={selectedProvider || "retell"}
                onFieldChange={updateFormField}
                validation={validation}
              />
            </CardContent>
          </Card>
        </section>

        {selectedProvider === "retell" ? (
          <section
            id="sources"
            ref={(el) => {
              if (el) sectionRefs.current["sources"] = el;
            }}
          >
            <SourcesDisplay
              sources={displaySources}
              onDeleteSource={(sourceId) => {
                // Prevent removing the last remaining source
                if ((displaySources || []).length <= 1) {
                  showError("A knowledge base must have at least one source.");
                  return;
                }
                // Check if it's a pending source (starts with 'pending-')
                if (sourceId.startsWith("pending-")) {
                  // Remove from pending sources
                  setPendingSources((prev) =>
                    prev.filter((source) => source.id !== sourceId)
                  );
                } else {
                  // Add existing source to pending deletions (don't call API yet)
                  setPendingDeletions((prev) => new Set(prev).add(sourceId));
                }
              }}
              onAddWebPages={() => setIsAddWebPageModalOpen(true)}
              onUploadFiles={() => setIsUploadFilesModalOpen(true)}
              onAddText={() => setIsAddTextModalOpen(true)}
              isLoading={isDetailFetching}
            />
          </section>
        ) : (
          <section
            id="content"
            ref={(el) => {
              if (el) sectionRefs.current["content"] = el;
            }}
          >
            <ContentSourcesForm
              formData={formData}
              selectedProvider={selectedProvider || "retell"}
              contentSources={contentSources}
              onFieldChange={updateFormField}
              onUpdateSelectedFiles={updateSelectedFiles}
              onAddTextContent={addTextContent}
              onRemoveTextContent={removeTextContent}
              onUpdateTextContent={updateTextContent}
              onAddUrl={addUrl}
              onRemoveUrl={removeUrl}
              onUpdateUrl={updateUrl}
              validation={validation}
            />
          </section>
        )}

        {selectedProvider === "vapi" && (
          <section
            id="vapi"
            ref={(el) => {
              if (el) sectionRefs.current["vapi"] = el;
            }}
          >
            <Card>
              <CardHeader>
                <CardTitle>AI Configuration</CardTitle>
                <CardDescription>
                  Additional settings specific to AI platform knowledge bases.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <VAPISettingsForm
                  formData={formData}
                  onFieldChange={updateFormField}
                  onAddVAPIKnowledgeBase={addVAPIKnowledgeBase}
                  onRemoveVAPIKnowledgeBase={removeVAPIKnowledgeBase}
                  onUpdateVAPIKnowledgeBase={updateVAPIKnowledgeBase}
                  onUpdateVAPIKBFiles={updateVAPIKBFiles}
                  validation={validation}
                />
              </CardContent>
            </Card>
          </section>
        )}
      </div>

      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              knowledge base named{" "}
              <span className="font-bold">{kb?.name || ""}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Text Modal */}
      <AddTextModal
        isOpen={isAddTextModalOpen}
        onClose={() => setIsAddTextModalOpen(false)}
        onSave={(data) => {
          // Add to pending sources for immediate UI display
          const newSource = {
            id: `pending-text-${Date.now()}`,
            type: "text" as const,
            title: data.title,
            content: data.text,
            isPending: true,
          };
          setPendingSources((prev) => [...prev, newSource]);
          setIsAddTextModalOpen(false);
        }}
        isLoading={false}
      />

      {/* Add Web Page Modal */}
      <AddWebPageModal
        isOpen={isAddWebPageModalOpen}
        onClose={() => setIsAddWebPageModalOpen(false)}
        onSave={(url) => {
          // Add to pending sources for immediate UI display
          const newSource = {
            id: `pending-url-${Date.now()}`,
            type: "url" as const,
            url: url,
            isPending: true,
          };
          setPendingSources((prev) => [...prev, newSource]);
          setIsAddWebPageModalOpen(false);
        }}
        isLoading={false}
      />

      {/* Upload Files Modal */}
      <UploadFilesModal
        isOpen={isUploadFilesModalOpen}
        onClose={() => setIsUploadFilesModalOpen(false)}
        onSave={(fileIds) => {
          // Add to pending sources for immediate UI display
          const newSources = fileIds.map((fileId) => ({
            id: fileId,
            type: "document" as const,
            filename: `File ${fileId}`, // TODO: Get actual filename
            isPending: true,
          }));
          setPendingSources((prev) => [...prev, ...newSources]);
          setIsUploadFilesModalOpen(false);
        }}
        isLoading={false}
      />
    </>
  );
}
