"use client";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useCreateAgent,
  useUpdateAgent,
  useAgencyInfo,
} from "@/hooks/api/useAgents";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { useToastContext } from "@/providers/ToastProvider";
import { Agent } from "@/types/agents";
import { Bot, Loader2, AlertTriangle, X, Plus } from "lucide-react";
import { useState } from "react";
import { useAgentForm } from "@/hooks/useAgentForm";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import { ERROR_MESSAGES } from "@/constants/agentDefaults";
import { BasicConfigForm } from "./forms/BasicConfigForm";
import { MessagesForm } from "./forms/MessagesForm";
import { VoiceConfigForm } from "./forms/VoiceConfigForm";
import { WelcomeMessageForm } from "./forms/WelcomeMessageForm";
import { AdvancedSettingsForm } from "./forms/AdvancedSettingsForm";
import { CalendarConfigForm } from "./forms/CalendarConfigForm";
import { SpeechSettingsForm } from "./forms/SpeechSettingsForm";

interface LabelsInputProps {
  labels: string[];
  onLabelsChange: (labels: string[]) => void;
}

function LabelsInput({ labels, onLabelsChange }: LabelsInputProps) {
  const [inputValue, setInputValue] = useState("");

  const handleAddLabel = () => {
    const trimmedValue = inputValue.trim();
    if (trimmedValue && !labels.includes(trimmedValue)) {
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
      handleAddLabel();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          type="text"
          placeholder="Enter a label and press Enter"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          className="flex-1"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAddLabel}
          disabled={!inputValue.trim() || labels.includes(inputValue.trim())}
        >
          <Plus className="h-4 w-4 mr-1" />
          Add
        </Button>
      </div>
      {labels.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {labels.map((label) => (
            <Badge
              key={label}
              variant="secondary"
              className="flex items-center gap-1 px-2 py-1"
            >
              {label}
              <button
                type="button"
                onClick={() => handleRemoveLabel(label)}
                className="ml-1 hover:bg-gray-300 rounded-full p-0.5"
                aria-label={`Remove ${label}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      {labels.length === 0 && (
        <p className="text-xs text-gray-500">
          No labels added. Labels help you organize and filter your agents.
        </p>
      )}
    </div>
  );
}

interface CreateAgentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingAgent?: Agent | null;
}

export function CreateAgentDialog({
  open,
  onOpenChange,
  editingAgent,
}: CreateAgentDialogProps) {
  const { data: agencyData } = useAgencyInfo();
  const { data: clientSettingsData } = useClientSettings();
  const createAgentMutation = useCreateAgent();
  const updateAgentMutation = useUpdateAgent();
  const { success, error: showError } = useToastContext();

  // Use client settings to get the client's own provider
  const selectedProvider =
    clientSettingsData?.data?.agency?.selectedProvider ||
    agencyData?.data?.agency?.selectedProvider;
  const canUseAI = agencyData?.data?.agency?.canUseAI;
  const isEditing = !!editingAgent;

  const {
    formData,
    activeTab,
    setActiveTab,
    availableModels,
    availableProviders,
    handleProviderChange,
    updateFormField,
  } = useAgentForm({
    editingAgent,
    selectedProvider,
    open,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!canUseAI) {
      showError(ERROR_MESSAGES.AGENCY_NOT_CONFIGURED);
      return;
    }

    // Validate required fields
    if (!formData.name?.trim()) {
      showError("Agent name is required");
      return;
    }

    if (!formData.voiceId?.trim()) {
      showError("Voice selection is required");
      return;
    }

    try {
      if (isEditing && editingAgent) {
        await updateAgentMutation.mutateAsync({
          agentId: editingAgent.id,
          data: formData,
        });
        success(`Agent "${formData.name}" updated successfully`);
      } else {
        await createAgentMutation.mutateAsync(formData);
        success(`Agent "${formData.name}" created successfully`);
      }
      onOpenChange(false);
    } catch (err: any) {
      const errorMessage = handleApiError(
        err,
        getErrorMessage(isEditing ? "update" : "create")
      );
      showError(errorMessage);
    }
  };

  const isLoading =
    createAgentMutation.isPending || updateAgentMutation.isPending;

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
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            {isEditing
              ? `Edit Agent: ${editingAgent?.name}`
              : "Create New Agent"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update your voice agent configuration"
              : "Configure your new AI voice agent with custom settings and behavior"}
          </DialogDescription>
          {selectedProvider && (
            <Badge variant="outline" className="w-fit">
              Provider: {selectedProvider.toUpperCase()}
            </Badge>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList
              className={`grid w-full ${
                selectedProvider === "retell" || selectedProvider === "vapi"
                  ? "grid-cols-6"
                  : "grid-cols-5"
              }`}
            >
              <TabsTrigger value="basic">Basic</TabsTrigger>
              <TabsTrigger value="messages">Messages</TabsTrigger>
              <TabsTrigger value="voice">Voice & Language</TabsTrigger>
              {(selectedProvider === "retell" ||
                selectedProvider === "vapi") && (
                <TabsTrigger value="speech">Speech</TabsTrigger>
              )}
              <TabsTrigger value="calendar">Calendar</TabsTrigger>
              <TabsTrigger value="advanced">Advanced</TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Basic Configuration</CardTitle>
                  <CardDescription>
                    Set up the core settings for your voice agent.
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
                    selectedProvider={selectedProvider || ""}
                    onProviderChange={handleProviderChange}
                    onFieldChange={updateFormField}
                  />
                </CardContent>
              </Card>

              {/* Welcome Message Configuration (Retell only) - Below Model Configuration */}
              {selectedProvider === "retell" && (
                <Card className="mt-4">
                  <CardHeader>
                    <CardTitle>Welcome Message Configuration</CardTitle>
                    <CardDescription>
                      Configure who speaks first and what the AI says when
                      starting a call
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <WelcomeMessageForm
                      formData={formData}
                      selectedProvider={selectedProvider}
                      onFieldChange={updateFormField}
                    />
                  </CardContent>
                </Card>
              )}

              {/* Labels Configuration */}
              <Card className="mt-4">
                <CardHeader>
                  <CardTitle>Labels</CardTitle>
                  <CardDescription>
                    Add labels to categorize and organize your agents
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <LabelsInput
                    labels={formData.labels || []}
                    onLabelsChange={(labels) =>
                      updateFormField("labels", labels)
                    }
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="messages" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Agent Messages</CardTitle>
                  <CardDescription>
                    Configure what your agent says in different situations
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <MessagesForm
                    formData={formData}
                    selectedProvider={selectedProvider}
                    onFieldChange={updateFormField}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="voice" className="space-y-4">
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
                    selectedProvider={selectedProvider}
                    onFieldChange={updateFormField}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {(selectedProvider === "retell" || selectedProvider === "vapi") && (
              <TabsContent value="speech" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Speech Settings</CardTitle>
                    <CardDescription>
                      Configure speech behavior and conversation flow for your
                      agent
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <SpeechSettingsForm
                      formData={formData}
                      onFieldChange={updateFormField}
                      selectedProvider={selectedProvider}
                    />
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            <TabsContent value="calendar" className="space-y-4">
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
            </TabsContent>

            <TabsContent value="advanced" className="space-y-4">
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
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2 mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isEditing ? "Update Agent" : "Create Agent"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
