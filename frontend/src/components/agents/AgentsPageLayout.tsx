"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Bot,
  Search,
  Plus,
  Loader2,
  AlertTriangle,
  MessageSquare,
  Phone,
  Settings,
  Cpu,
  Calendar,
  GitMerge,
  Save,
  Trash2,
  Mic,
  BarChart3,
  X,
} from "lucide-react";
import {
  useAgents,
  useAgencyInfo,
  useCreateAgent,
  useUpdateAgent,
  useDeleteAgent,
} from "@/hooks/api/useAgents";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import { ERROR_MESSAGES } from "@/constants/agentDefaults";
import { Agent, CreateAgentRequest, UpdateAgentRequest } from "@/types/agents";
import { useAgentForm } from "@/hooks/useAgentForm";
import { BasicConfigForm } from "./forms/BasicConfigForm";
import { MessagesForm } from "./forms/MessagesForm";
import { VoiceConfigForm } from "./forms/VoiceConfigForm";
import { WelcomeMessageForm } from "./forms/WelcomeMessageForm";
import { CalendarConfigForm } from "./forms/CalendarConfigForm";
import { AdvancedSettingsForm } from "./forms/AdvancedSettingsForm";
import { SpeechSettingsForm } from "./forms/SpeechSettingsForm";
import { PostCallAnalysisForm } from "./forms/PostCallAnalysisForm";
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
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { PlansSelectionDialog } from "../plans/PlansSelectionDialog";

// Helper function to get colorful style for labels
const getLabelColor = (label: string) => {
  // Color options for labels
  const colorOptions = [
    "bg-blue-100 text-blue-700 border-blue-300",
    "bg-purple-100 text-purple-700 border-purple-300",
    "bg-pink-100 text-pink-700 border-pink-300",
    "bg-green-100 text-green-700 border-green-300",
    "bg-yellow-100 text-yellow-700 border-yellow-300",
    "bg-indigo-100 text-indigo-700 border-indigo-300",
    "bg-teal-100 text-teal-700 border-teal-300",
    "bg-orange-100 text-orange-700 border-orange-300",
  ];

  // Use label hash for consistent color per label
  const hash = label
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colorOptions[hash % colorOptions.length];
};

export function AgentsPageLayout() {
  const {
    data: agentsData,
    isLoading: agentsLoading,
    error: agentsError,
  } = useAgents();
  const { data: agencyData, isLoading: agencyLoading } = useAgencyInfo();
  const { data: clientSettingsData } = useClientSettings();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [activeTab, setActiveTab] = useState("model");
  const [currentFormData, setCurrentFormData] = useState<any>(null);
  const agents = agentsData?.data?.agents || [];
  // Use client settings to get the client's own provider, fallback to agents data
  const selectedProvider =
    clientSettingsData?.data?.agency?.selectedProvider ||
    agentsData?.data?.selectedProvider;
  const canUseAI = agencyData?.data?.agency?.canUseAI;
  // Plans dialog state
  const [plansDialogOpen, setPlansDialogOpen] = useState(false);
  const handleBuyPlan = () => {
    setPlansDialogOpen(true);
  };

  // Subscription status for footer card
  const { data: subscriptionData, isLoading: subscriptionLoading } =
    useSubscriptionStatus();
  const subscription = subscriptionData?.subscription;
  // Filter agents based on search query
  const filteredAgents = agents.filter(
    (agent) =>
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.model.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Get selected agent
  const selectedAgent: Agent | null =
    (selectedAgentId
      ? agents.find((agent) => agent.id === selectedAgentId)
      : null) || null;

  // Auto-select first agent if none selected and agents exist
  useEffect(() => {
    if (!selectedAgentId && !isCreatingNew && filteredAgents.length > 0) {
      setSelectedAgentId(filteredAgents[0].id);
    }
  }, [filteredAgents, selectedAgentId, isCreatingNew]);

  const handleCreateNew = () => {
    setIsCreatingNew(true);
    setSelectedAgentId(null);
    setCurrentFormData(null); // Clear form data
  };

  const handleSelectAgent = (agentId: string) => {
    setSelectedAgentId(agentId);
    setIsCreatingNew(false);
    setCurrentFormData(null); // Clear form data
  };

  const handleCancelCreate = () => {
    setIsCreatingNew(false);
    setCurrentFormData(null); // Clear form data
    if (filteredAgents.length > 0) {
      setSelectedAgentId(filteredAgents[0].id);
    }
  };

  const handleAgentCreated = (newAgent: Agent) => {
    setIsCreatingNew(false);
    setSelectedAgentId(newAgent.id);
    setCurrentFormData(null); // Clear form data
  };

  const handleAgentUpdated = (updatedAgent: Agent) => {
    // The agent list will be automatically updated by React Query
    // We just need to keep the current selection
  };

  const handleAgentDeleted = () => {
    setSelectedAgentId(null);
    // The useEffect will auto-select the next agent
  };

  const handleFormDataChange = (formData: any) => {
    setCurrentFormData(formData);
  };

  if (agencyLoading || agentsLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
          <span className="text-lg text-gray-600">Loading agents...</span>
        </div>
      </div>
    );
  }

  if (!canUseAI) {
    return (
      <div className="flex h-full items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="flex items-center justify-center w-16 h-16 bg-amber-100 rounded-full mb-4">
              <AlertTriangle className="w-8 h-8 text-amber-500" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Agency Not Configured
            </h3>
            <p className="text-gray-600 text-center mb-6">
              Your agency is not configured to use AI providers. Please contact
              your agency administrator to set up AI provider access.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gray-50">
      {/* Left Sidebar - Agents List */}
      <div className="w-80 border-r border-gray-200 flex flex-col bg-white">
        {/* Header */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Voice Agents
            </h2>
            <Button
              size="sm"
              onClick={subscription ? handleCreateNew : handleBuyPlan}
            >
              <Plus className="h-4 w-4 mr-1" />
              New
            </Button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search agents..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Agents List */}
        <div className="flex-1 overflow-y-auto">
          {filteredAgents.length === 0 && !isCreatingNew ? (
            <div className="p-6 text-center">
              <Bot className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">No agents found</p>

              <Button
                onClick={subscription ? handleCreateNew : handleBuyPlan}
                size="sm"
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Agent
              </Button>
            </div>
          ) : (
            <div className="p-2">
              {/* New Agent Entry (when creating) */}
              {isCreatingNew && (
                <div className="p-3 mb-2 bg-primary-50 border-2 border-primary-200 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-primary-600" />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-primary-900 truncate">
                        {currentFormData?.name || "New Agent"}
                      </div>
                      <div className="text-xs text-primary-600 truncate">
                        {currentFormData?.model
                          ? `${currentFormData.modelProvider || "openai"}/${
                              currentFormData.model
                            }`
                          : "Configure your agent"}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Existing Agents */}
              {filteredAgents.map((agent) => (
                <div
                  key={agent.id}
                  className={`p-3 mb-2 rounded-lg cursor-pointer transition-colors ${
                    selectedAgentId === agent.id && !isCreatingNew
                      ? "bg-primary-50 border-2 border-primary-200"
                      : "hover:bg-gray-50 border-2 border-transparent"
                  }`}
                  onClick={() => handleSelectAgent(agent.id)}
                >
                  <div className="flex items-center gap-2">
                    <Bot
                      className={`h-4 w-4 ${
                        selectedAgentId === agent.id && !isCreatingNew
                          ? "text-primary-600"
                          : "text-gray-600"
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-900 truncate">
                        {agent.name}
                      </div>
                      <div className="text-xs text-gray-500 truncate">
                        {agent.modelProvider || "openai"}/{agent.model}
                      </div>
                      {/* Labels - shown below all information */}
                      {agent.labels && agent.labels.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {agent.labels.map((label) => (
                            <Badge
                              key={label}
                              variant="outline"
                              className={`text-xs px-1.5 py-0.5 ${getLabelColor(
                                label
                              )}`}
                            >
                              {label}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {selectedAgent || isCreatingNew ? (
          <AgentDetailsPanel
            agent={selectedAgent}
            isCreatingNew={isCreatingNew}
            onCancelCreate={handleCancelCreate}
            onAgentCreated={handleAgentCreated}
            onAgentUpdated={handleAgentUpdated}
            onAgentDeleted={handleAgentDeleted}
            onFormDataChange={handleFormDataChange}
            selectedProvider={selectedProvider}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <Bot className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Select an agent to get started
              </h3>
              <p className="text-gray-600 mb-4">
                Choose an agent from the sidebar or create a new one
              </p>
              <Button onClick={subscription ? handleCreateNew : handleBuyPlan}>
                <Plus className="h-4 w-4 mr-2" />
                Create New Agent
              </Button>
            </div>
          </div>
        )}
      </div>
      <PlansSelectionDialog
        open={plansDialogOpen}
        onOpenChange={setPlansDialogOpen}
      />
    </div>
  );
}

interface LabelsSectionProps {
  labels: string[];
  onLabelsChange: (labels: string[]) => void;
}

function LabelsSection({ labels, onLabelsChange }: LabelsSectionProps) {
  const [inputValue, setInputValue] = useState("");
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const defaultLabels = ["inbound", "outbound"];

  const handleAddLabel = (label: string) => {
    if (label && !labels.includes(label) && labels.length < 3) {
      onLabelsChange([...labels, label]);
    }
    if (label === inputValue.trim()) {
      setInputValue("");
    }
  };

  const handleAddCustomLabel = () => {
    const trimmedValue = inputValue.trim();
    if (trimmedValue && !labels.includes(trimmedValue) && labels.length < 3) {
      onLabelsChange([...labels, trimmedValue]);
      setInputValue("");
    }
  };

  const handleRemoveLabel = (labelToRemove: string) => {
    onLabelsChange(labels.filter((label) => label !== labelToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddCustomLabel();
    }
  };

  const handleDefaultLabelClick = (label: string) => {
    handleAddLabel(label);
    setIsPopoverOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {labels.map((label) => (
        <Badge
          key={label}
          variant="secondary"
          className="flex items-center gap-1 px-2 py-1 text-xs"
        >
          {label}
          <button
            type="button"
            onClick={() => handleRemoveLabel(label)}
            className="ml-1 hover:bg-gray-300 rounded-full p-0.5 transition-colors"
            aria-label={`Remove ${label}`}
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}
      {labels.length < 3 && (
        <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-gray-500 hover:text-gray-700"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add Label
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-3" align="start">
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-medium text-gray-700 mb-2">
                  Select a label:
                </p>
                {defaultLabels.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleDefaultLabelClick(label)}
                    disabled={labels.includes(label) || labels.length >= 3}
                    className={`w-full text-left px-2 py-1.5 rounded text-xs transition-colors ${
                      labels.includes(label) || labels.length >= 3
                        ? "text-gray-400 cursor-not-allowed bg-gray-50"
                        : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="border-t pt-2 space-y-2">
                <p className="text-xs font-medium text-gray-700">
                  Or add custom label:
                </p>
                <div className="flex items-center gap-1">
                  <Input
                    type="text"
                    placeholder="Enter label..."
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="h-8 text-xs"
                    autoFocus
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddCustomLabel}
                    disabled={
                      !inputValue.trim() ||
                      labels.includes(inputValue.trim()) ||
                      labels.length >= 3
                    }
                    className="h-8 px-2 text-xs"
                  >
                    Add
                  </Button>
                </div>
              </div>
              {labels.length >= 3 && (
                <p className="text-xs text-amber-600 mt-2">
                  Maximum 3 labels allowed
                </p>
              )}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

interface AgentDetailsPanelProps {
  agent: Agent | null;
  isCreatingNew: boolean;
  onCancelCreate: () => void;
  onAgentCreated: (agent: Agent) => void;
  onAgentUpdated: (agent: Agent) => void;
  onAgentDeleted: () => void;
  onFormDataChange?: (formData: any) => void;
  selectedProvider: string | undefined;
}

const getNavigationItems = (selectedProvider?: string) => {
  const baseItems = [
    { id: "model", label: "Model", icon: Cpu },
    { id: "voice", label: "Voice", icon: Phone },
    { id: "calendar", label: "Calendar", icon: Calendar },
    { id: "functions", label: "Functions", icon: GitMerge },
    { id: "advanced", label: "Advanced", icon: Settings },
  ];

  // Add speech settings for Retell and VAPI agents
  if (selectedProvider === "retell" || selectedProvider === "vapi") {
    baseItems.splice(2, 0, { id: "speech", label: "Speech", icon: Mic });
    // Post Call Analysis only for Retell
    if (selectedProvider === "retell") {
      baseItems.splice(3, 0, {
        id: "postCallAnalysis",
        label: "Post Call Analysis",
        icon: BarChart3,
      });
    }
  }

  return baseItems;
};

function AgentDetailsPanel({
  agent,
  isCreatingNew,
  onCancelCreate,
  onAgentCreated,
  onAgentUpdated,
  onAgentDeleted,
  onFormDataChange,
  selectedProvider,
}: AgentDetailsPanelProps) {
  const createAgentMutation = useCreateAgent();
  const updateAgentMutation = useUpdateAgent();
  const deleteAgentMutation = useDeleteAgent();
  const { success, error: showError } = useToastContext();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [postCallAnalysisValid, setPostCallAnalysisValid] = useState(true);

  const [activeSection, setActiveSection] = useState("model");
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const {
    formData,
    availableModels,
    availableProviders,
    handleProviderChange,
    updateFormField,
  } = useAgentForm({
    editingAgent: agent,
    selectedProvider: selectedProvider as "vapi" | "retell" | undefined,
    open: true, // Always "open" since we're not using a dialog
  });

  const agentName = isCreatingNew
    ? formData.name || "New Agent"
    : agent?.name || "Unknown Agent";
  const agentId = isCreatingNew ? "Creating..." : agent?.id || "N/A";
  const isLoading =
    createAgentMutation.isPending ||
    updateAgentMutation.isPending ||
    deleteAgentMutation.isPending;

  // Initialize labels with default "inbound" and "outbound" if empty
  useEffect(() => {
    if (isCreatingNew && (!formData.labels || formData.labels.length === 0)) {
      updateFormField("labels", ["inbound", "outbound"]);
    } else if (
      agent &&
      (!formData.labels || formData.labels.length === 0) &&
      (!agent.labels || agent.labels.length === 0)
    ) {
      updateFormField("labels", ["inbound", "outbound"]);
    }
  }, [isCreatingNew]);

  // Debounced callback to update parent - only updates sidebar after user stops typing
  const debouncedFormDataChange = useDebouncedCallback(
    (data: any) => {
      if (onFormDataChange) {
        onFormDataChange(data);
      }
    },
    300 // Wait 300ms after user stops typing
  );

  // Notify parent about form data changes (debounced for performance)
  useEffect(() => {
    debouncedFormDataChange(formData);
  }, [formData, debouncedFormDataChange]);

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
      if (ref) {
        observer.observe(ref);
      }
    });

    return () => {
      Object.values(currentRefs).forEach((ref) => {
        if (ref) {
          observer.unobserve(ref);
        }
      });
    };
  }, [observerCallback]);

  const handleCreateAgent = async () => {
    console.log(formData, "formData");

    // Validate required fields
    if (!formData.name?.trim()) {
      showError("Agent name is required");
      return;
    }

    if (!formData.voiceId?.trim()) {
      showError("Voice selection is required");
      return;
    }

    // Validate Post Call Analysis if provider is Retell
    if (
      selectedProvider === "retell" &&
      formData.postCallAnalysis &&
      formData.postCallAnalysis.length > 0
    ) {
      const validatePostCallAnalysis = (window as any)
        .__validatePostCallAnalysis;
      if (validatePostCallAnalysis && !validatePostCallAnalysis()) {
        showError(
          "Please fix Post Call Analysis validation errors before submitting"
        );
        return;
      }
      if (!postCallAnalysisValid) {
        showError(
          "Please fix Post Call Analysis validation errors before submitting"
        );
        return;
      }
    }

    try {
      const newAgentResponse = await createAgentMutation.mutateAsync(
        formData as CreateAgentRequest
      );
      success(`Agent "${formData.name}" created successfully`);
      onAgentCreated(newAgentResponse.data.agent);
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("create"));
      showError(errorMessage);
    }
  };

  const handleUpdateAgent = async () => {
    if (!agent) return;

    // Validate required fields
    if (!formData.name?.trim()) {
      showError("Agent name is required");
      return;
    }

    if (!formData.voiceId?.trim()) {
      showError("Voice selection is required");
      return;
    }

    // Validate Post Call Analysis if provider is Retell
    if (
      selectedProvider === "retell" &&
      formData.postCallAnalysis &&
      formData.postCallAnalysis.length > 0
    ) {
      const validatePostCallAnalysis = (window as any)
        .__validatePostCallAnalysis;
      if (validatePostCallAnalysis && !validatePostCallAnalysis()) {
        showError(
          "Please fix Post Call Analysis validation errors before submitting"
        );
        return;
      }
      if (!postCallAnalysisValid) {
        showError(
          "Please fix Post Call Analysis validation errors before submitting"
        );
        return;
      }
    }

    try {
      const updatedAgentResponse = await updateAgentMutation.mutateAsync({
        agentId: agent.id,
        data: formData as UpdateAgentRequest,
      });
      success(`Agent "${formData.name}" updated successfully`);
      onAgentUpdated(updatedAgentResponse.data.agent);
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("update"));
      showError(errorMessage);
    }
  };

  const handleDeleteAgent = async () => {
    if (!agent) return;
    try {
      await deleteAgentMutation.mutateAsync(agent.id);
      success(`Agent "${agent.name}" deleted successfully.`);
      onAgentDeleted();
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("delete"));
      showError(errorMessage);
    } finally {
      setIsDeleteDialogOpen(false);
    }
  };

  const handleNavClick = (id: string) => {
    const section = sectionRefs.current[id];
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Fixed Header & Navigation */}
      <div className="bg-white border-b border-gray-200 flex-shrink-0">
        {/* Header */}
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{agentName}</h1>
              <p className="text-sm text-gray-500">ID: {agentId}</p>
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
                  <Button
                    size="sm"
                    onClick={handleCreateAgent}
                    disabled={isLoading}
                  >
                    {isLoading && (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    )}
                    Create Agent
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setIsDeleteDialogOpen(true)}
                    disabled={
                      deleteAgentMutation.isPending ||
                      updateAgentMutation.isPending
                    }
                  >
                    {deleteAgentMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4 mr-2" />
                    )}
                    Delete
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleUpdateAgent}
                    disabled={
                      deleteAgentMutation.isPending ||
                      updateAgentMutation.isPending
                    }
                  >
                    {updateAgentMutation.isPending ? (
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

          {/* Labels Section */}
          <LabelsSection
            labels={formData.labels || []}
            onLabelsChange={(labels) => updateFormField("labels", labels)}
          />
        </div>
        {/* Navigation */}
        <div className="px-6">
          <div className="flex items-center gap-4">
            {getNavigationItems(selectedProvider).map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`flex items-center gap-2 py-3 border-b-2 transition-all duration-200 ease-in-out ${
                  activeSection === item.id
                    ? "border-primary-500 text-primary-700"
                    : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                <item.icon
                  className={`h-4 w-4 transition-colors duration-200 ${
                    activeSection === item.id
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

      {/* Scrollable Content */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6"
      >
        {/* Model Section */}
        <section
          id="model"
          ref={(el) => {
            sectionRefs.current["model"] = el;
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Model Configuration</CardTitle>
              <CardDescription>
                Configure the AI model and basic settings for your voice agent.
                {selectedProvider === "retell" &&
                  " Voice AI supports OpenAI models only."}
                {selectedProvider === "vapi" &&
                  " AI Platform supports both OpenAI and Anthropic models."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BasicConfigForm
                formData={formData}
                availableProviders={availableProviders}
                availableModels={availableModels}
                selectedProvider={selectedProvider as string}
                onProviderChange={handleProviderChange}
                onFieldChange={updateFormField}
              />
            </CardContent>
          </Card>

          {/* Welcome Message Configuration (Retell only) - Below Model Configuration */}
          {selectedProvider === "retell" && (
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Welcome Message Configuration</CardTitle>
                <CardDescription>
                  Configure who speaks first and what the AI says when starting
                  a call
                </CardDescription>
              </CardHeader>
              <CardContent>
                <WelcomeMessageForm
                  formData={formData}
                  selectedProvider={
                    selectedProvider as "retell" | "vapi" | undefined
                  }
                  onFieldChange={updateFormField}
                />
              </CardContent>
            </Card>
          )}
        </section>

        {/* Voice Section */}
        <section
          id="voice"
          ref={(el) => {
            sectionRefs.current["voice"] = el;
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Voice & Language Settings</CardTitle>
              <CardDescription>
                Configure how your agent sounds and what language it speaks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <VoiceConfigForm
                formData={formData}
                selectedProvider={
                  selectedProvider as "retell" | "vapi" | undefined
                }
                onFieldChange={updateFormField}
              />
            </CardContent>
          </Card>
        </section>

        {/* Speech Settings Section - For Retell and VAPI agents */}
        {(selectedProvider === "retell" || selectedProvider === "vapi") && (
          <section
            id="speech"
            ref={(el) => {
              sectionRefs.current["speech"] = el;
            }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Speech Settings</CardTitle>
                <CardDescription>
                  Configure speech behavior and conversation flow for your agent
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SpeechSettingsForm
                  formData={formData}
                  onFieldChange={updateFormField}
                  selectedProvider={
                    selectedProvider as "retell" | "vapi" | undefined
                  }
                />
              </CardContent>
            </Card>
          </section>
        )}

        {/* Post Call Analysis Section - Only for Retell agents */}
        {selectedProvider === "retell" && (
          <section
            id="postCallAnalysis"
            ref={(el) => {
              sectionRefs.current["postCallAnalysis"] = el;
            }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Post Call Analysis</CardTitle>
                <CardDescription>
                  Define variables to extract from call transcripts for analysis
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PostCallAnalysisForm
                  formData={formData}
                  onFieldChange={updateFormField}
                  onValidationChange={setPostCallAnalysisValid}
                  selectedProvider={
                    selectedProvider as "retell" | "vapi" | undefined
                  }
                />
              </CardContent>
            </Card>
          </section>
        )}

        {/* Calendar Section */}
        <section
          id="calendar"
          ref={(el) => {
            sectionRefs.current["calendar"] = el;
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Calendar Settings</CardTitle>
              <CardDescription>
                Configure calendar integration for this agent
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CalendarConfigForm
                formData={formData}
                onFieldChange={updateFormField}
              />
            </CardContent>
          </Card>
        </section>

        {/* Functions Section */}
        <section
          id="functions"
          ref={(el) => {
            sectionRefs.current["functions"] = el;
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Agent Messages & Functions</CardTitle>
              <CardDescription>
                Configure what your agent says and what functions it can perform
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MessagesForm
                formData={formData}
                selectedProvider={
                  selectedProvider as "retell" | "vapi" | undefined
                }
                onFieldChange={updateFormField}
              />
            </CardContent>
          </Card>
        </section>

        {/* Advanced Section */}
        <section
          id="advanced"
          ref={(el) => {
            sectionRefs.current["advanced"] = el;
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Advanced Settings</CardTitle>
              <CardDescription>
                Optional advanced configuration for your agent
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AdvancedSettingsForm
                formData={formData}
                onFieldChange={updateFormField}
              />
            </CardContent>
          </Card>
        </section>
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
              agent named <span className="font-bold">{agent?.name || ""}</span>{" "}
              and all of its associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAgent}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
