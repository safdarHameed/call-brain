const AgentsService = require("../agentsService");
const { VapiClient } = require("@vapi-ai/server-sdk");
const { SUPPORTED_MODELS } = require("../../constants/models"); // ✅ Import from constants

function validateAgentInput(data) {
  const errors = [];
  if (!data.provider || !SUPPORTED_MODELS.vapi[data.provider]) {
    errors.push("Invalid or missing provider.");
  }
  if (
    !data.model ||
    !SUPPORTED_MODELS.vapi[data.provider]?.includes(data.model)
  ) {
    errors.push("Invalid or missing model for selected provider.");
  }
  if (
    typeof data.temperature !== "number" ||
    data.temperature < 0 ||
    data.temperature > 2
  ) {
    errors.push("Temperature must be a number between 0 and 2.");
  }
  if (
    typeof data.maxTokens !== "number" ||
    data.maxTokens < 50 ||
    data.maxTokens > 1000
  ) {
    errors.push("maxTokens must be a number between 50 and 1000.");
  }
  // Add more validation as needed
  return errors;
}

// ✅ Voice provider mapping helper
function getVoiceConfig(data) {
  // Map frontend provider names to actual provider names
  const PROVIDER_MAPPING = {
    platform: "vapi",
    "11labs": "11labs", // Direct mapping for new format
    premium: "11labs", // Legacy support for old format
  };

  // Default to "platform" (vapi) if no provider specified
  const frontendProvider = data.voiceProvider || "platform";
  const actualProvider = PROVIDER_MAPPING[frontendProvider] || "vapi";

  return {
    provider: actualProvider,
    voiceId: data.voiceId || null,
  };
}

/**
 * Adapter for Vapi provider.
 * Implements the AgentsService interface.
 */
class VapiAgentsAdapter extends AgentsService {
  constructor(apiKey) {
    super();
    this.apiKey = apiKey;
    this.vapiClient = new VapiClient({ token: apiKey });
  }

  async createAgent(data, tools = []) {
    // Validate input
    const errors = validateAgentInput(data);
    if (errors.length > 0) {
      return { success: false, errors };
    }

    // Prepare request body for SDK
    const payload = {
      firstMessage: data.firstMessage || "",
      name: data.name || "Unnamed Agent",
      model: {
        provider: data.provider,
        model: data.model,
        temperature: data.temperature,
        maxTokens: data.maxTokens,
        toolIds: Array.isArray(data.toolIds) ? data.toolIds : [],
        messages: [
          {
            content: data.systemPrompt || "",
            role: "system",
          },
        ],
      },
      voicemailMessage: data.voicemailMessage || "",
      endCallMessage: data.endCallMessage || "",
      serverMessages: ["end-of-call-report"],
      server: {
        url: `${process.env.BASE_URL}/api/webhooks/vapi-agents`,
      },
      // ✅ Add voice configuration
      voice: getVoiceConfig(data),
    };

    // ✅ Add VAPI assistant-level configuration fields (at top level, not in voice object)
    if (data.backgroundSound !== undefined && data.backgroundSound !== "") {
      payload.backgroundSound = data.backgroundSound;
    }
    if (data.backgroundSoundUrl !== undefined && data.backgroundSoundUrl !== "") {
      payload.backgroundSoundUrl = data.backgroundSoundUrl;
    }
    // Note: inputMinCharacters and punctuationBoundaries are not supported by VAPI API
    // These fields are stored in our database but not sent to VAPI

    // ✅ Add Start Speaking Plan (VAPI)
    if (data.startSpeakingPlan) {
      const startPlan = {};
      if (data.startSpeakingPlan.waitSeconds !== undefined) {
        startPlan.waitSeconds = data.startSpeakingPlan.waitSeconds;
      }
      if (data.startSpeakingPlan.smartEndpointingPlan) {
        const sep = data.startSpeakingPlan.smartEndpointingPlan;
        // Only include smartEndpointingPlan if provider is not "off"
        // Valid providers: "vapi", "livekit", "custom-endpointing-model"
        if (sep.provider && sep.provider !== "off") {
          startPlan.smartEndpointingPlan = {};
          startPlan.smartEndpointingPlan.provider = sep.provider;
          if (sep.waitFunction) {
            startPlan.smartEndpointingPlan.waitFunction = sep.waitFunction;
          }
          if (sep.threshold !== undefined) {
            startPlan.smartEndpointingPlan.threshold = sep.threshold;
          }
          if (sep.onPunctuationSeconds !== undefined) {
            startPlan.smartEndpointingPlan.onPunctuationSeconds =
              sep.onPunctuationSeconds;
          }
          if (sep.onNoPunctuationSeconds !== undefined) {
            startPlan.smartEndpointingPlan.onNoPunctuationSeconds =
              sep.onNoPunctuationSeconds;
          }
        }
      }
      if (Object.keys(startPlan).length > 0) {
        payload.startSpeakingPlan = startPlan;
      }
    }

    // ✅ Add Stop Speaking Plan (VAPI)
    if (data.stopSpeakingPlan) {
      const stopPlan = {};
      if (data.stopSpeakingPlan.numWords !== undefined) {
        stopPlan.numWords = data.stopSpeakingPlan.numWords;
      }
      if (data.stopSpeakingPlan.voiceSeconds !== undefined) {
        stopPlan.voiceSeconds = data.stopSpeakingPlan.voiceSeconds;
      }
      if (data.stopSpeakingPlan.backoffSeconds !== undefined) {
        stopPlan.backoffSeconds = data.stopSpeakingPlan.backoffSeconds;
      }
      if (Object.keys(stopPlan).length > 0) {
        payload.stopSpeakingPlan = stopPlan;
      }
    }

    // Note: interruptionPhrases and acknowledgementPhrases are not supported by VAPI API
    // These fields are stored in our database but not sent to VAPI

    // ✅ Add call timeout settings (VAPI)
    if (data.silenceTimeoutSeconds !== undefined) {
      payload.silenceTimeoutSeconds = data.silenceTimeoutSeconds;
    }
    if (data.maxDurationSeconds !== undefined) {
      payload.maxDurationSeconds = data.maxDurationSeconds;
    }

    try {
      const result = await this.vapiClient.assistants.create(payload);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  // Other methods remain as stubs for now
  async listAgents() {
    try {
      const result = await this.vapiClient.assistants.list();
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }
  async getAgent(id) {
    try {
      const result = await this.vapiClient.assistants.get(id);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }
  async validateToolIds(toolIds) {
    if (!toolIds || !Array.isArray(toolIds) || toolIds.length === 0) {
       return [];
    }

    const uniqueIds = [...new Set(toolIds)];
    console.log(`Validating ${uniqueIds.length} tool IDs with Vapi...`);

    // Execute validations in parallel for better performance
    const validationPromises = uniqueIds.map(async (id) => {
      try {
        await this.vapiClient.tools.get(id);
        return id;
      } catch (error) {
        console.warn(
          `⚠️ Tool ID ${id} not found in Vapi. Removing from agent configuration.`
        );
        return null;
      }
    });

    const results = await Promise.all(validationPromises);
    
    // Filter out nulls (failed validations)
    return results.filter(Boolean);
  }

  async updateAgent(id, data, tools = []) {
    // Prepare payload (allow partial updates)
    const payload = {};

    // Handle name field
    if (data.name !== undefined) {
      payload.name = data.name;
    }

    // Handle message fields
    if (data.firstMessage !== undefined)
      payload.firstMessage = data.firstMessage;
    if (data.voicemailMessage !== undefined)
      payload.voicemailMessage = data.voicemailMessage;
    if (data.endCallMessage !== undefined)
      payload.endCallMessage = data.endCallMessage;

    // ✅ Add voice configuration handling
    if (data.voiceId !== undefined) {
      payload.voice = getVoiceConfig(data);
    }

    // ✅ Handle VAPI assistant-level configuration fields (at top level)
    if (data.backgroundSound !== undefined) {
      payload.backgroundSound = data.backgroundSound !== "" ? data.backgroundSound : undefined;
    }
    if (data.backgroundSoundUrl !== undefined) {
      payload.backgroundSoundUrl = data.backgroundSoundUrl !== "" ? data.backgroundSoundUrl : undefined;
    }
    // Note: inputMinCharacters and punctuationBoundaries are not supported by VAPI API
    // These fields are stored in our database but not sent to VAPI

    // ✅ Handle Start Speaking Plan updates
    if (data.startSpeakingPlan !== undefined) {
      const startPlan = {};
      if (data.startSpeakingPlan.waitSeconds !== undefined) {
        startPlan.waitSeconds = data.startSpeakingPlan.waitSeconds;
      }
      if (data.startSpeakingPlan.smartEndpointingPlan) {
        const sep = data.startSpeakingPlan.smartEndpointingPlan;
        // Only include smartEndpointingPlan if provider is not "off"
        // Valid providers: "vapi", "livekit", "custom-endpointing-model"
        if (sep.provider && sep.provider !== "off") {
          startPlan.smartEndpointingPlan = {};
          startPlan.smartEndpointingPlan.provider = sep.provider;
          if (sep.waitFunction) {
            startPlan.smartEndpointingPlan.waitFunction = sep.waitFunction;
          }
          if (sep.threshold !== undefined) {
            startPlan.smartEndpointingPlan.threshold = sep.threshold;
          }
          if (sep.onPunctuationSeconds !== undefined) {
            startPlan.smartEndpointingPlan.onPunctuationSeconds =
              sep.onPunctuationSeconds;
          }
          if (sep.onNoPunctuationSeconds !== undefined) {
            startPlan.smartEndpointingPlan.onNoPunctuationSeconds =
              sep.onNoPunctuationSeconds;
          }
        }
      }
      if (Object.keys(startPlan).length > 0) {
        payload.startSpeakingPlan = startPlan;
      }
    }

    // ✅ Handle Stop Speaking Plan updates
    if (data.stopSpeakingPlan !== undefined) {
      const stopPlan = {};
      if (data.stopSpeakingPlan.numWords !== undefined) {
        stopPlan.numWords = data.stopSpeakingPlan.numWords;
      }
      if (data.stopSpeakingPlan.voiceSeconds !== undefined) {
        stopPlan.voiceSeconds = data.stopSpeakingPlan.voiceSeconds;
      }
      if (data.stopSpeakingPlan.backoffSeconds !== undefined) {
        stopPlan.backoffSeconds = data.stopSpeakingPlan.backoffSeconds;
      }
      if (Object.keys(stopPlan).length > 0) {
        payload.stopSpeakingPlan = stopPlan;
      }
    }

    // Note: interruptionPhrases and acknowledgementPhrases are not supported by VAPI API
    // These fields are stored in our database but not sent to VAPI

    // ✅ Handle call timeout settings updates
    if (data.silenceTimeoutSeconds !== undefined) {
      payload.silenceTimeoutSeconds = data.silenceTimeoutSeconds;
    }
    if (data.maxDurationSeconds !== undefined) {
      payload.maxDurationSeconds = data.maxDurationSeconds;
    }

    // Handle model configuration - Vapi expects nested model object
    if (
      data.model !== undefined ||
      data.provider !== undefined ||
      data.temperature !== undefined ||
      data.maxTokens !== undefined ||
      data.toolIds !== undefined ||
      data.systemPrompt !== undefined
    ) {
      // Get current assistant to preserve existing model config
      let currentModel = {};
      try {
        const currentAssistant = await this.vapiClient.assistants.get(id);
        currentModel = currentAssistant.model || {};
      } catch (error) {
        console.warn(
          "Could not fetch current assistant model config:",
          error.message
        );
      }

      const aiModel = data.model || currentModel.model || "gpt-4o";
      payload.model = {
        provider: data.provider || currentModel.provider || "openai",
        model: aiModel,
        temperature:
          data.temperature !== undefined
            ? data.temperature
            : currentModel.temperature,
        maxTokens:
          data.maxTokens !== undefined
            ? data.maxTokens
            : currentModel.maxTokens,
        toolIds:
          data.toolIds !== undefined
            ? Array.isArray(data.toolIds)
              ? await this.validateToolIds(data.toolIds)
              : []
            : currentModel.toolIds || [],
        messages: [
          {
            content:
              data.systemPrompt !== undefined
                ? data.systemPrompt
                : currentModel.messages && currentModel.messages[0]
                ? currentModel.messages[0].content
                : "",
            role: "system",
          },
        ],
      };
    }

    try {
      const result = await this.vapiClient.assistants.update(id, payload);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }
  async deleteAgent(id) {
    try {
      const result = await this.vapiClient.assistants.delete(id);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }
}

module.exports = VapiAgentsAdapter;
