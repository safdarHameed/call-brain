export interface SpeechSettings {
  backgroundSound: string;
  ambientSoundVolume: number;
  responsiveness: number;
  interruptionSensitivity: number;
  enableBackchanneling: boolean;
  backchannelFrequency: number;
  backchannelWords: string[];
  enableSpeechNormalization: boolean;
  voiceSpeed: number;
  volume: number;
  reminderMessageFrequency: {
    seconds: number;
    times: number;
  };
}

// VAPI-specific speech plans
export interface SmartEndpointingPlan {
  provider: "off" | "livekit" | "vapi" | "krisp" | "deepgram-flux" | "assembly";
  waitFunction?: string; // For LiveKit: e.g., "200 + 8000 * x"
  threshold?: number; // For Krisp: 0-1
  onPunctuationSeconds?: number;
  onNoPunctuationSeconds?: number;
}

export interface StartSpeakingPlan {
  waitSeconds?: number; // Wait time before speaking (default: 0.4)
  smartEndpointingPlan?: SmartEndpointingPlan;
}

export interface StopSpeakingPlan {
  numWords?: number; // Words needed to interrupt (default: 0)
  voiceSeconds?: number; // Voice activity detection time (default: 0.2)
  backoffSeconds?: number; // Pause before resuming (default: 1)
}

export interface WelcomeMessageConfig {
  startSpeaker: "user" | "agent";
  welcomeMessageType: "static" | "dynamic";
  welcomeMessage?: string;
  beginAfterUserSilenceMs?: number;
}

export interface Agent {
  id: string;
  name: string;
  provider: "retell" | "vapi";
  modelProvider?: "openai" | "anthropic";
  model: string;
  temperature?: number;
  maxTokens: number;
  firstMessage: string;
  welcomeMessageConfig?: WelcomeMessageConfig;
  systemPrompt?: string;
  voicemailMessage: string;
  endCallMessage: string;
  toolIds: string[];
  knowledgeBaseIds: string[];
  language: string;
  voiceId: string;
  voiceProvider?: string;
  backgroundSound?: string; // VAPI only - Background sound preset (e.g., "office", "cafe")
  backgroundSoundUrl?: string; // VAPI only - Custom background sound URL (overrides backgroundSound)
  inputMinCharacters?: number; // VAPI only - Minimum characters for voice input
  punctuationBoundaries?: string[]; // VAPI only - Punctuation boundaries
  speechSettings?: SpeechSettings;
  startSpeakingPlan?: StartSpeakingPlan; // VAPI only
  stopSpeakingPlan?: StopSpeakingPlan; // VAPI only
  interruptionPhrases?: string[]; // VAPI only
  acknowledgementPhrases?: string[]; // VAPI only
  silenceTimeoutSeconds?: number; // VAPI only - seconds of silence before call ends
  maxDurationSeconds?: number; // VAPI only - maximum call duration in seconds
  labels?: string[]; // Array of labels for categorizing agents
  isActive: boolean;
  webhookUrl?: string;
  calendarProvider?: "ghl" | "google";
  calendarId?: string;
  googleCalendarId?: string;
  bookingTag?: string;
  postCallAnalysis?: PostCallAnalysisVariable[];
  createdAt: string;
  updatedAt: string;
}

export interface AgentListResponse {
  success: boolean;
  data: {
    agents: Agent[];
    count: number;
    selectedProvider: "retell" | "vapi";
  };
  message: string;
}

export interface AgentResponse {
  success: boolean;
  data: {
    agent: Agent;
  };
  message: string;
}

export interface PostCallAnalysisVariable {
  type: "string" | "enum" | "boolean" | "number";
  name: string;
  description: string;
  examples?: string[]; // For string type
  choices?: string[]; // For enum type
  ghlCustomField?: {
    id: string;
    name: string;
    fieldKey?: string;
    dataType?: string;
    options?: Array<string | { id?: string; value?: string; label?: string }>;
  } | null;
  missingOnGHL?: boolean;
  missingonGHL?: boolean;
}

export interface CreateAgentRequest {
  name: string;
  provider: "openai" | "anthropic"; // This will be the modelProvider in the payload
  model: string;
  temperature: number;
  maxTokens: number;
  firstMessage: string;
  welcomeMessageConfig?: WelcomeMessageConfig;
  systemPrompt?: string;
  voicemailMessage: string;
  endCallMessage: string;
  toolIds?: string[];
  knowledgeBaseIds?: string[];
  language: string;
  voiceId: string;
  voiceProvider?: string; // "platform" or "premium"
  backgroundSound?: string; // VAPI only - Background sound preset (e.g., "office", "cafe")
  backgroundSoundUrl?: string; // VAPI only - Custom background sound URL (overrides backgroundSound)
  inputMinCharacters?: number; // VAPI only - Minimum characters for voice input
  punctuationBoundaries?: string[]; // VAPI only - Punctuation boundaries
  speechSettings?: SpeechSettings;
  startSpeakingPlan?: StartSpeakingPlan; // VAPI only
  stopSpeakingPlan?: StopSpeakingPlan; // VAPI only
  interruptionPhrases?: string[]; // VAPI only
  acknowledgementPhrases?: string[]; // VAPI only
  silenceTimeoutSeconds?: number; // VAPI only - seconds of silence before call ends
  maxDurationSeconds?: number; // VAPI only - maximum call duration in seconds
  labels?: string[]; // Array of labels for categorizing agents
  webhookUrl?: string;
  calendarProvider?: "ghl" | "google";
  calendarId?: string;
  googleCalendarId?: string;
  bookingTag?: string;
  postCallAnalysis?: PostCallAnalysisVariable[];
}

export interface UpdateAgentRequest extends Partial<CreateAgentRequest> {}

export interface KnowledgeBase {
  id: string;
  name: string;
  provider: "retell" | "vapi";
  description: string;
  linkedToAgents: string[];
}

export interface AgentKnowledgeBasesResponse {
  success: boolean;
  data: {
    agent: {
      id: string;
      name: string;
      provider: string;
    };
    knowledgeBases: KnowledgeBase[];
    count: number;
  };
  message: string;
}

export interface AgencyInfo {
  id: string;
  email: string;
  selectedProvider: "retell" | "vapi";
  isConfigured: boolean;
  canUseAI: boolean;
}

export interface AgencyInfoResponse {
  success: boolean;
  data: {
    agency: AgencyInfo;
  };
  message: string;
}

export const SUPPORTED_MODELS = {
  retell: {
    openai: ["gpt-4o", "gpt-4o-mini"],
    retell: ["gpt-4o", "gpt-4o-mini"],
  },
  vapi: {
    openai: [
      "chatgpt-4o-latest",
      "gpt-4o-mini",
      "gpt-4-turbo",
      "gpt-4",
      "gpt-3.5-turbo",
      "o1-preview",
      "o1-mini",
    ],
    anthropic: [
      "claude-3-opus-20240229",
      "claude-3-sonnet-20240229",
      "claude-3-haiku-20240307",
      "claude-3-5-sonnet-20240620",
    ],
  },
} as const;

export const SUPPORTED_LANGUAGES = [
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "es-ES", label: "Spanish (Spain)" },
  { value: "es-MX", label: "Spanish (Mexico)" },
  { value: "fr-FR", label: "French" },
  { value: "de-DE", label: "German" },
  { value: "it-IT", label: "Italian" },
  { value: "pt-BR", label: "Portuguese (Brazil)" },
  { value: "ja-JP", label: "Japanese" },
  { value: "ko-KR", label: "Korean" },
  { value: "zh-CN", label: "Chinese (Simplified)" },
] as const;

export const VOICE_OPTIONS = [
  { value: "11labs-Adrian", label: "Adrian (11Labs)" },
  { value: "11labs-Alice", label: "Alice (11Labs)" },
  { value: "11labs-Brian", label: "Brian (11Labs)" },
  { value: "11labs-Charlie", label: "Charlie (11Labs)" },
  { value: "11labs-Emily", label: "Emily (11Labs)" },
  { value: "openai-alloy", label: "Alloy (OpenAI)" },
  { value: "openai-echo", label: "Echo (OpenAI)" },
  { value: "openai-fable", label: "Fable (OpenAI)" },
  { value: "openai-onyx", label: "Onyx (OpenAI)" },
  { value: "openai-nova", label: "Nova (OpenAI)" },
  { value: "openai-shimmer", label: "Shimmer (OpenAI)" },
] as const;
