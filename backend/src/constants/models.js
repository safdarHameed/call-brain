/**
 * Centralized configuration for supported AI models and voices
 * Used across multiple services and controllers
 */

const SUPPORTED_MODELS = {
  retell: {
    openai: ["gpt-4o", "gpt-4o-mini"],
  },
  vapi: {
    openai: [
      // Latest GPT models
      "gpt-5",
      "gpt-5-mini",
      "gpt-5-nano",

      // GPT-4.1 series
      "gpt-4.1",
      "gpt-4.1-mini",
      "gpt-4.1-nano",
      "gpt-4.1-2025-04-14",
      "gpt-4.1-mini-2025-04-14",
      "gpt-4.1-nano-2025-04-14",
      "gpt-4.1-2025-04-14:westus",
      "gpt-4.1-2025-04-14:eastus2",

      // GPT-4o series
      "chatgpt-4o-latest",
      "gpt-4o",
      "gpt-4o-mini",
      "gpt-4o-2024-11-20",
      "gpt-4o-2024-08-06",
      "gpt-4o-2024-05-13",
      "gpt-4o-mini-2024-07-18",
      "gpt-4o-2024-11-20:westus",

      // O series
      "o3",
      "o3-mini",
      "o4-mini",
      "o1-mini",
      "o1-mini-2024-09-12",

      // Realtime models
      "gpt-4o-realtime-preview-2024-12-17",
      "gpt-4o-mini-realtime-preview-2024-12-17",
      "gpt-realtime-2025-08-28",
      "gpt-4o-realtime-preview-2024-10-01",

      // Legacy models
      "gpt-4-turbo",
      "gpt-4-turbo-2024-04-09",
      "gpt-4-turbo-preview",
      "gpt-4-0125-preview",
      "gpt-4-1106-preview",
      "gpt-4",
      "gpt-3.5-turbo",
      "gpt-3.5-turbo-0125",
      "gpt-3.5-turbo-1106",
    ],
    anthropic: [
      // Claude 3 series
      "claude-3-opus-20240229",
      "claude-3-sonnet-20240229",
      "claude-3-haiku-20240307",

      // Claude 3.5 series
      "claude-3-5-sonnet-20240620",
      "claude-3-5-sonnet-20241022",
      "claude-3-5-haiku-20241022",

      // Claude 3.7 series
      "claude-3-7-sonnet-20250219",

      // Claude 4 series
      "claude-opus-4-20250514",
      "claude-sonnet-4-20250514",

      // Claude 4.5 series
      "claude-sonnet-4-5-20250929",
      "claude-haiku-4-5-20251001",
    ],
  },
};

const SUPPORTED_VOICES = {
  retell: {
    "11labs": [
      "11labs-Adrian",
      "11labs-Amritanshu",
      "11labs-Amy",
      "11labs-Andrew",
      "11labs-Anna",
      "11labs-Anthony",
      "11labs-Billy",
      "11labs-Bing",
      "11labs-Brian",
      "11labs-Carola",
      "11labs-charlie",
      "11labs-Chloe",
      "11labs-Cimo",
      "11labs-Cleo",
      "11labs-Dorothy",
    ],
    platform: [
      "openai-Adrian",
      "openai-Alloy",
      "openai-Amy",
      "openai-Andrew",
      "openai-Anna",
      "openai-Anthony",
      "openai-Ash",
      "openai-Ballad",
      "openai-Brian",
      "openai-Carola",
      "openai-Cedar",
    ],
  },
  vapi: {
    "11labs": [
      "burt",
      "marissa",
      "andrea",
      "sarah",
      "phillip",
      "steve",
      "joseph",
      "myra",
      "paula",
      "ryan",
      "drew",
      "paul",
      "mrb",
      "matilda",
      "mark",
    ],
    platform: [
      "Elliot",
      "Kylie",
      "Rohan",
      "Lily",
      "Savannah",
      "Hana",
      "Neha",
      "Cole",
      "Harry",
      "Paige",
      "Spencer",
    ],
  },
};

module.exports = {
  SUPPORTED_MODELS,
  SUPPORTED_VOICES,
};
