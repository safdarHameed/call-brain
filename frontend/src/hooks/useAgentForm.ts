import { useState, useEffect, useMemo, useCallback } from "react";
import { Agent, CreateAgentRequest } from "@/types/agents";
import { AGENT_DEFAULTS } from "@/constants/agentDefaults";
import { useSupportedModels } from "@/hooks/api/useModels";
import {
  RETELL_DEFAULT_POST_CALL_FIELDS,
  ensureDefaultRetellFields,
} from "@/constants/retellDefaults";

interface UseAgentFormProps {
  editingAgent?: Agent | null;
  selectedProvider?: "retell" | "vapi";
  open: boolean;
}

export function useAgentForm({
  editingAgent,
  selectedProvider,
  open,
}: UseAgentFormProps) {
  const [formData, setFormData] = useState<CreateAgentRequest>({
    name: "",
    provider: "openai",
    model: "gpt-4o",
    temperature: selectedProvider === "vapi" 
      ? AGENT_DEFAULTS.VAPI.TEMPERATURE 
      : AGENT_DEFAULTS.TEMPERATURE,
    maxTokens: selectedProvider === "vapi" 
      ? AGENT_DEFAULTS.VAPI.MAX_TOKENS 
      : AGENT_DEFAULTS.MAX_TOKENS,
    firstMessage: AGENT_DEFAULTS.FIRST_MESSAGE,
    welcomeMessageConfig: {
      startSpeaker: "agent",
      welcomeMessageType: "static",
      welcomeMessage: AGENT_DEFAULTS.FIRST_MESSAGE,
      beginAfterUserSilenceMs: undefined,
    },
    systemPrompt: "",
    voicemailMessage: AGENT_DEFAULTS.VOICEMAIL_MESSAGE,
    endCallMessage: AGENT_DEFAULTS.END_CALL_MESSAGE,
    language: AGENT_DEFAULTS.LANGUAGE,
    voiceId: AGENT_DEFAULTS.VOICE_ID,
    voiceProvider: "platform", // Default to platform
    speechSettings: AGENT_DEFAULTS.SPEECH_SETTINGS,
    toolIds: [],
    knowledgeBaseIds: [],
    webhookUrl: "",
    calendarProvider: "ghl",
    calendarId: "",
    googleCalendarId: "",
    bookingTag: "",
    postCallAnalysis: [],
    labels: [],
  });

  const [activeTab, setActiveTab] = useState("basic");

  // Fetch models from API - no need to pass provider since it's determined by agency
  const { data: modelsData, isLoading: modelsLoading } = useSupportedModels();

  // Reset form when dialog opens/closes or editing agent changes
  useEffect(() => {
    if (editingAgent) {
      setFormData({
        name: editingAgent.name,
        provider: editingAgent.modelProvider || "openai", // ✅ Map modelProvider to provider
        model: editingAgent.model,
        temperature: editingAgent.temperature !== undefined 
          ? editingAgent.temperature 
          : (selectedProvider === "vapi" ? AGENT_DEFAULTS.VAPI.TEMPERATURE : AGENT_DEFAULTS.TEMPERATURE),
        maxTokens: editingAgent.maxTokens !== undefined
          ? editingAgent.maxTokens
          : (selectedProvider === "vapi" ? AGENT_DEFAULTS.VAPI.MAX_TOKENS : AGENT_DEFAULTS.MAX_TOKENS),
        firstMessage: editingAgent.firstMessage,
        welcomeMessageConfig: editingAgent.welcomeMessageConfig || {
          startSpeaker: "agent",
          welcomeMessageType: "static",
          welcomeMessage:
            editingAgent.firstMessage || AGENT_DEFAULTS.FIRST_MESSAGE,
          beginAfterUserSilenceMs: undefined,
        },
        systemPrompt: editingAgent.systemPrompt || "",
        voicemailMessage: editingAgent.voicemailMessage,
        endCallMessage: editingAgent.endCallMessage,
        language: editingAgent.language,
        voiceId: editingAgent.voiceId,
        voiceProvider: editingAgent.voiceProvider,
        backgroundSound: editingAgent.backgroundSound,
        backgroundSoundUrl: editingAgent.backgroundSoundUrl,
        inputMinCharacters: editingAgent.inputMinCharacters,
        punctuationBoundaries: editingAgent.punctuationBoundaries,
        speechSettings:
          editingAgent.speechSettings || AGENT_DEFAULTS.SPEECH_SETTINGS,
        startSpeakingPlan:
          editingAgent.startSpeakingPlan ||
          (selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.START_SPEAKING_PLAN
            : undefined),
        stopSpeakingPlan:
          editingAgent.stopSpeakingPlan ||
          (selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.STOP_SPEAKING_PLAN
            : undefined),
        interruptionPhrases:
          editingAgent.interruptionPhrases ||
          (selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.INTERRUPTION_PHRASES
            : undefined),
        acknowledgementPhrases:
          editingAgent.acknowledgementPhrases ||
          (selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.ACKNOWLEDGEMENT_PHRASES
            : undefined),
        silenceTimeoutSeconds:
          editingAgent.silenceTimeoutSeconds !== undefined
            ? editingAgent.silenceTimeoutSeconds
            : selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.SILENCE_TIMEOUT_SECONDS
            : undefined,
        maxDurationSeconds:
          editingAgent.maxDurationSeconds !== undefined
            ? editingAgent.maxDurationSeconds
            : selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.MAX_DURATION_SECONDS
            : undefined,
        toolIds: editingAgent.toolIds || [],
        knowledgeBaseIds: editingAgent.knowledgeBaseIds || [],
        webhookUrl: editingAgent.webhookUrl || "",
        calendarProvider: editingAgent.calendarProvider || "ghl",
        calendarId: editingAgent.calendarId || "",
        googleCalendarId: editingAgent.googleCalendarId || "",
        bookingTag: editingAgent.bookingTag || "",
        postCallAnalysis: selectedProvider === "retell"
          ? ensureDefaultRetellFields(editingAgent.postCallAnalysis || [])
          : editingAgent.postCallAnalysis || [],
        labels: editingAgent.labels || [],
      });
    } else {
      const defaultProvider =
        selectedProvider === "retell" ? "openai" : "openai";
      
      // Default post-call analysis fields for Retell agents
      const defaultPostCallAnalysis =
        selectedProvider === "retell"
          ? RETELL_DEFAULT_POST_CALL_FIELDS.map((field) => ({ ...field }))
          : [];

      // Use provider-specific defaults
      const defaultTemperature = selectedProvider === "vapi"
        ? AGENT_DEFAULTS.VAPI.TEMPERATURE
        : AGENT_DEFAULTS.TEMPERATURE;
      const defaultMaxTokens = selectedProvider === "vapi"
        ? AGENT_DEFAULTS.VAPI.MAX_TOKENS
        : AGENT_DEFAULTS.MAX_TOKENS;

      setFormData({
        name: "",
        provider: defaultProvider,
        model: "gpt-4o",
        temperature: defaultTemperature,
        maxTokens: defaultMaxTokens,
        firstMessage: AGENT_DEFAULTS.FIRST_MESSAGE,
        welcomeMessageConfig: {
          startSpeaker: "agent",
          welcomeMessageType: "static",
          welcomeMessage: AGENT_DEFAULTS.FIRST_MESSAGE,
          beginAfterUserSilenceMs: undefined,
        },
        systemPrompt: "",
        voicemailMessage: AGENT_DEFAULTS.VOICEMAIL_MESSAGE,
        endCallMessage: AGENT_DEFAULTS.END_CALL_MESSAGE,
        language: AGENT_DEFAULTS.LANGUAGE,
        voiceId: AGENT_DEFAULTS.VOICE_ID,
        voiceProvider: "platform", // Default to platform
        backgroundSound: undefined,
        backgroundSoundUrl: undefined,
        inputMinCharacters: undefined,
        punctuationBoundaries: undefined,
        speechSettings: AGENT_DEFAULTS.SPEECH_SETTINGS,
        startSpeakingPlan:
          selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.START_SPEAKING_PLAN
            : undefined,
        stopSpeakingPlan:
          selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.STOP_SPEAKING_PLAN
            : undefined,
        interruptionPhrases:
          selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.INTERRUPTION_PHRASES
            : undefined,
        acknowledgementPhrases:
          selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.ACKNOWLEDGEMENT_PHRASES
            : undefined,
        silenceTimeoutSeconds:
          selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.SILENCE_TIMEOUT_SECONDS
            : undefined,
        maxDurationSeconds:
          selectedProvider === "vapi"
            ? AGENT_DEFAULTS.VAPI.MAX_DURATION_SECONDS
            : undefined,
        toolIds: [],
        knowledgeBaseIds: [],
        webhookUrl: "",
        calendarProvider: "ghl",
        calendarId: "",
        googleCalendarId: "",
        bookingTag: "",
        postCallAnalysis: defaultPostCallAnalysis,
        labels: ["inbound", "outbound"], // Default labels
      });
    }
    setActiveTab("basic");
  }, [editingAgent, open, selectedProvider]);

  // Memoized available models calculation
  const availableModels = useMemo((): string[] => {
    if (!formData.provider || !modelsData?.data?.models) {
      return [];
    }

    // modelsData.data.models contains all models for the agency's selected provider
    const providerKey =
      formData.provider as keyof typeof modelsData.data.models;
    const models = modelsData.data.models[providerKey];

    if (!models || models.length === 0) {
      return [];
    }

    return [...models];
  }, [formData.provider, modelsData]);

  // Memoized available providers calculation
  const availableProviders = useMemo((): Array<{
    value: string;
    label: string;
  }> => {
    if (!modelsData?.data?.modelProviders) return [];

    return modelsData.data.modelProviders;
  }, [modelsData]);

  // ✅ FIXED: Memoized provider change handler - now uses dynamic API data
  const handleProviderChange = useCallback(
    (provider: "openai" | "anthropic") => {
      if (!modelsData?.data?.models) {
        return;
      }

      // Get available models for the selected provider from API data
      const providerKey = provider as keyof typeof modelsData.data.models;
      const availableModels = modelsData.data.models[providerKey];

      if (!availableModels || availableModels.length === 0) {
        // Don't change the provider if no models are available
        return;
      }

      // Set the first available model as default
      const defaultModel = availableModels[0];

      setFormData((prev) => {
        const newFormData = {
          ...prev,
          provider,
          model: defaultModel,
        };

        return newFormData;
      });
    },
    [modelsData, formData.provider] // ✅ Depend on modelsData instead of selectedProvider
  );

  // Memoized form field update handlers
  const updateFormField = useCallback(
    (field: keyof CreateAgentRequest, value: any) => {
      setFormData((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  return {
    formData,
    setFormData,
    activeTab,
    setActiveTab,
    availableModels,
    availableProviders,
    handleProviderChange,
    updateFormField,
    modelsLoading, // ✅ Add loading state
  };
}
