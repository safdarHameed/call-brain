export const AGENT_DEFAULTS = {
  TEMPERATURE: 0.7,
  MAX_TOKENS: 500,
  LANGUAGE: "en-US",
  VOICE_ID: "",
  FIRST_MESSAGE: "Hello! How can I help you today?",
  VOICEMAIL_MESSAGE:
    "Please leave a message after the beep, and I'll get back to you as soon as possible.",
  END_CALL_MESSAGE: "Thank you for calling. Have a great day!",
  SPEECH_SETTINGS: {
    backgroundSound: "none",
    ambientSoundVolume: 1.0,
    responsiveness: 1,
    interruptionSensitivity: 1,
    enableBackchanneling: false,
    backchannelFrequency: 0.8,
    backchannelWords: [] as string[],
    enableSpeechNormalization: false,
    voiceSpeed: 1.0,
    volume: 1.0,
    reminderMessageFrequency: {
      seconds: 10,
      times: 1,
    },
  },
  // Provider-specific defaults
  VAPI: {
    TEMPERATURE: 0.5,
    MAX_TOKENS: 250,
    START_SPEAKING_PLAN: {
      waitSeconds: 0.4,
      smartEndpointingPlan: {
        provider: "off" as const,
      },
    },
    STOP_SPEAKING_PLAN: {
      numWords: 0,
      voiceSeconds: 0.2,
      backoffSeconds: 1,
    },
    INTERRUPTION_PHRASES: [] as string[],
    ACKNOWLEDGEMENT_PHRASES: [] as string[],
    SILENCE_TIMEOUT_SECONDS: undefined as number | undefined, // Optional - no default
    MAX_DURATION_SECONDS: undefined as number | undefined, // Optional - no default
  },
  RETELL: {
    TEMPERATURE: 0.7,
    MAX_TOKENS: 500,
  },
} as const;

export const FORM_VALIDATION = {
  NAME_MAX_LENGTH: 100,
  MAX_TOKENS_MIN: 50,
  MAX_TOKENS_MAX: 2000,
  TEMPERATURE_MIN: 0,
  TEMPERATURE_MAX: 2,
  TEMPERATURE_STEP: 0.1,
} as const;

export const ERROR_MESSAGES = {
  AGENCY_NOT_CONFIGURED:
    "Your agency is not configured to use AI. Please contact your agency administrator.",
  CREATE_FAILED: "Failed to create agent",
  UPDATE_FAILED: "Failed to update agent",
  DELETE_FAILED: "Failed to delete agent",
  GENERIC_ERROR: "An unexpected error occurred",
} as const;
