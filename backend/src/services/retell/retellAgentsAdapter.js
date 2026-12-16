const AgentsService = require("../agentsService");
const Retell = require("retell-sdk");
// Import required models
const Agent = require("../../models/agent");
const Tool = require("../../models/tool");

// Supported providers and models for Retell AI
const SUPPORTED_MODELS = {
  openai: ["gpt-4o", "gpt-4o-mini"], // Based on Retell AI's likely model support
  anthropic: [], // Retell AI doesn't support Anthropic models
  retell: ["gpt-4o", "gpt-4o-mini"], // Retell AI-specific model options
};

function stripGhlMetadata(postCallAnalysis) {
  if (!Array.isArray(postCallAnalysis)) {
    return undefined;
  }

  return postCallAnalysis.map((item) => {
    if (!item || typeof item !== "object") {
      return item;
    }
    const { ghlCustomField, ...rest } = item;
    return rest;
  });
}

function validateAgentInput(data) {
  const errors = [];
  if (!data.provider || !SUPPORTED_MODELS[data.provider]) {
    errors.push("Invalid or missing provider.");
  }
  if (!data.model || !SUPPORTED_MODELS[data.provider]?.includes(data.model)) {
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
  return errors;
}

/**
 * Adapter for Retell AI provider.
 * Implements the AgentsService interface.
 */
class RetellAIAgentsAdapter extends AgentsService {
  constructor(apiKey) {
    super();
    this.apiKey = apiKey;
    this.retellClient = new Retell({ apiKey });
  }

  async createAgent(data, tools = []) {
    // Validate input
    const errors = validateAgentInput(data);
    if (errors.length > 0) {
      return { success: false, errors };
    }
    try {
      // Prepare general_tools from database tools
      const generalTools = tools.map((tool) => ({
        type: "custom",
        name: tool.name,
        url: tool.url,
        description: tool.description,
        speak_during_execution: tool.speak_during_execution,
        speak_after_execution: tool.speak_after_execution,
        parameters: tool.parameters,
        execution_message_description: tool.execution_message_description,
        timeout_ms: tool.timeout_ms,
      }));

      // Create Retell LLM with tools and knowledge bases

      // Map welcome message configuration to Retell API format
      const welcomeConfig = data.welcomeMessageConfig || {};
      const startSpeaker =
        welcomeConfig.startSpeaker || (data.firstMessage ? "agent" : "user");
      const welcomeMessageType =
        welcomeConfig.welcomeMessageType ||
        (data.firstMessage ? "static" : "dynamic");

      const llmPayload = {
        model: data.model || "gpt-4o", // Default to gpt-4o if model is unsupported
        model_temperature: data.temperature,
        // Note: max_tokens is not supported by Retell API - removed
        start_speaker: startSpeaker, // "user" or "agent"
        general_prompt: data.systemPrompt || "", // Global prompt for agent personality
        general_tools: generalTools,
      };

      // Set begin_message only if static message is configured
      // If dynamic, omit begin_message to let AI generate from prompt
      if (welcomeMessageType === "static") {
        const staticMessage =
          welcomeConfig.welcomeMessage || data.firstMessage || "";
        if (staticMessage) {
          llmPayload.begin_message = staticMessage;
        }
      }
      // If dynamic, don't set begin_message (AI will generate from prompt)

      // Set begin_after_user_silence_ms only if user speaks first
      if (startSpeaker === "user" && welcomeConfig.beginAfterUserSilenceMs) {
        llmPayload.begin_after_user_silence_ms =
          welcomeConfig.beginAfterUserSilenceMs;
      }

      // Add knowledge bases if provided
      if (data.knowledgeBaseIds && data.knowledgeBaseIds.length > 0) {
        llmPayload.knowledge_base_ids = data.knowledgeBaseIds;
        console.log(
          "📚 [CREATE AGENT] Adding knowledge bases to LLM:",
          data.knowledgeBaseIds
        );
      }

      const llmResponse = await this.retellClient.llm.create(llmPayload);
      const llmId = llmResponse.llm_id;

      // Prepare payload for Retell AI agent creation
      const agentName = data.agentName || data.name || "DefaultAgent";

      // Build webhook URL for call tracking and billing
      // IMPORTANT: Always use OUR system webhook (for billing/usage tracking)
      // User's custom webhook (if provided) will be stored in DB and called from our webhook
      const baseUrl = process.env.BASE_URL;
      const systemWebhookUrl = `${baseUrl}/api/webhooks/retell-agents`;

      const payload = {
        response_engine: { type: "retell-llm", llm_id: llmId },
        agent_name: agentName,
        voice_id: data.voiceId || "11labs-Adrian",
        voicemail_message: data.voicemailMessage || "",
        // Note: end_call_message is not supported by Retell API
        // End call messages should be handled via end_call tool description or system prompt
        webhook_url: systemWebhookUrl, // ✅ System webhook (required for billing)
        post_call_analysis_model: "gpt-4o-mini",
        // voice_model: process.env.RETELL_VOICE_MODEL || "eleven_turbo_v2",
        language: process.env.RETELL_LANGUAGE || "en-US",
        enable_voicemail_detection: true,
        max_call_duration_ms: 3600000,
        end_call_after_silence_ms: 600000,
      };

      const sanitizedPostCallAnalysis = stripGhlMetadata(data.postCallAnalysis);
      if (Array.isArray(sanitizedPostCallAnalysis)) {
        payload.post_call_analysis_data = sanitizedPostCallAnalysis;
      }

      // Log both webhooks for clarity
      console.log(`🔗 Retell system webhook: ${systemWebhookUrl}`);
      if (data.webhookUrl) {
        console.log(
          `🔗 User custom webhook (will be forwarded): ${data.webhookUrl}`
        );
      }

      // Add speech settings if provided
      if (data.speechSettings) {
        const s = data.speechSettings;

        // Map speech settings to Retell AI format (based on actual API documentation)

        // Responsiveness: Range 0-1, default 1 (1 = most responsive)
        if (s.responsiveness !== undefined) {
          payload.responsiveness = Math.max(
            0,
            Math.min(1, s.responsiveness / 10)
          ); // Convert 1-10 scale to 0-1
        }

        // Interruption Sensitivity: Range 0-1, default 1 (1 = most sensitive)
        if (s.interruptionSensitivity !== undefined) {
          payload.interruption_sensitivity = Math.max(
            0,
            Math.min(1, s.interruptionSensitivity / 10)
          ); // Convert 1-10 scale to 0-1
        }

        // Enable Backchanneling
        if (s.enableBackchanneling !== undefined) {
          payload.enable_backchannel = s.enableBackchanneling;
        }

        // Backchannel Frequency: Range 0-1, default 0.8
        if (s.backchannelFrequency !== undefined) {
          payload.backchannel_frequency = Math.max(
            0,
            Math.min(1, s.backchannelFrequency)
          );
        }

        // Backchannel Words (optional custom words)
        if (s.backchannelWords && Array.isArray(s.backchannelWords)) {
          payload.backchannel_words = s.backchannelWords;
        }

        // Voice Speed: Range 0.5-2, default 1
        if (s.voiceSpeed !== undefined) {
          payload.voice_speed = Math.max(0.5, Math.min(2, s.voiceSpeed));
        }

        // Volume: Range 0-2, default 1
        if (s.volume !== undefined) {
          payload.volume = Math.max(0, Math.min(2, s.volume));
        }

        // Reminder Trigger: in milliseconds, default 10000 (10 seconds)
        if (s.reminderMessageFrequency && s.reminderMessageFrequency.seconds) {
          payload.reminder_trigger_ms =
            s.reminderMessageFrequency.seconds * 1000;
        }

        // Map reminder max count (times) to Retell API
        if (
          s.reminderMessageFrequency &&
          s.reminderMessageFrequency.times !== undefined
        ) {
          const rawTimes = Number(s.reminderMessageFrequency.times);
          const normalizedTimes = Number.isFinite(rawTimes)
            ? Math.max(0, Math.floor(rawTimes))
            : undefined;
          if (normalizedTimes !== undefined) {
            payload.reminder_max_count = normalizedTimes;
          }
        }

        // Background Sound - Supported by Retell API
        if (s.backgroundSound !== undefined) {
          payload.ambient_sound =
            s.backgroundSound === "none" ? null : s.backgroundSound;
        }

        // Ambient Sound Volume - Supported by Retell API
        if (s.ambientSoundVolume !== undefined) {
          payload.ambient_sound_volume = Math.max(
            0,
            Math.min(2, s.ambientSoundVolume)
          );
        }

        // Speech Normalization - Supported by Retell API
        if (s.enableSpeechNormalization !== undefined) {
          payload.normalize_for_speech = s.enableSpeechNormalization;
        }
      }

      const result = await this.retellClient.agent.create(payload);
      result.name = agentName;
      console.log(result, "retell agent result");
      return { success: true, data: { id: result.agent_id, ...result } };
    } catch (error) {
      console.log(error, "retell agent error");
      return {
        success: false,
        error: error?.response?.data || error.error.message || error,
      };
    }
  }

  // Stub methods for other operations
  async listAgents() {
    try {
      const result = await this.retellClient.agent.list();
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
      const result = await this.retellClient.agent.retrieve(id);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error:
          error?.response?.data ||
          error.error?.message ||
          error.message ||
          error,
      };
    }
  }

  async updateAgent(id, data, tools = []) {
    // Validate updatable fields (only check fields present in data)
    const errors = [];
    if (data.provider && !SUPPORTED_MODELS[data.provider]) {
      errors.push("Invalid provider specified");
    }
    if (
      data.model &&
      data.provider &&
      !SUPPORTED_MODELS[data.provider]?.includes(data.model)
    ) {
      errors.push(
        `Model ${data.model} not supported for provider ${data.provider}`
      );
    }
    if (
      data.temperature !== undefined &&
      (typeof data.temperature !== "number" ||
        data.temperature < 0 ||
        data.temperature > 2)
    ) {
      errors.push("Temperature must be between 0 and 2");
    }
    if (
      data.maxTokens !== undefined &&
      (typeof data.maxTokens !== "number" ||
        data.maxTokens < 50 ||
        data.maxTokens > 1000)
    ) {
      errors.push("maxTokens must be between 50 and 1000");
    }
    if (errors.length > 0) {
      return { success: false, errors };
    }

    try {
      // Get existing agent to maintain immutable fields
      const existingAgent = await this.retellClient.agent.retrieve(id);

      const updatePayload = {};

      // Always ensure webhook URL is set for call tracking and billing
      // User's custom webhook (if provided) will be stored in DB and forwarded from our webhook
      const baseUrl = process.env.BASE_URL;
      const systemWebhookUrl = `${baseUrl}/api/webhooks/retell-agents`;
      updatePayload.webhook_url = systemWebhookUrl;

      console.log(`🔗 Updating Retell system webhook: ${systemWebhookUrl}`);
      if (data.webhookUrl) {
        console.log(
          `🔗 User custom webhook (will be forwarded): ${data.webhookUrl}`
        );
      }

      // Map updatable agent fields from data
      // Handle both name and agentName fields (name takes precedence for Retell)
      if (data.name || data.agentName) {
        updatePayload.agent_name = data.name || data.agentName;
      }
      if (data.voicemailMessage)
        updatePayload.voicemail_message = data.voicemailMessage;
      // Note: end_call_message is not supported by Retell API
      // End call messages should be handled via end_call tool description or system prompt
      if (data.language) updatePayload.language = data.language;

      // Handle speech settings updates
      if (data.speechSettings) {
        const s = data.speechSettings;

        // Responsiveness: Range 0-1, default 1 (1 = most responsive)
        if (s.responsiveness !== undefined) {
          updatePayload.responsiveness = Math.max(
            0,
            Math.min(1, s.responsiveness / 10)
          ); // Convert 1-10 scale to 0-1
        }

        // Interruption Sensitivity: Range 0-1, default 1 (1 = most sensitive)
        if (s.interruptionSensitivity !== undefined) {
          updatePayload.interruption_sensitivity = Math.max(
            0,
            Math.min(1, s.interruptionSensitivity / 10)
          ); // Convert 1-10 scale to 0-1
        }

        // Enable Backchanneling
        if (s.enableBackchanneling !== undefined) {
          updatePayload.enable_backchannel = s.enableBackchanneling;
        }

        // Backchannel Frequency: Range 0-1, default 0.8
        if (s.backchannelFrequency !== undefined) {
          updatePayload.backchannel_frequency = Math.max(
            0,
            Math.min(1, s.backchannelFrequency)
          );
        }

        // Backchannel Words (optional custom words)
        if (s.backchannelWords !== undefined) {
          updatePayload.backchannel_words = s.backchannelWords;
        }

        // Voice Speed: Range 0.5-2, default 1
        if (s.voiceSpeed !== undefined) {
          updatePayload.voice_speed = Math.max(0.5, Math.min(2, s.voiceSpeed));
        }

        // Volume: Range 0-2, default 1
        if (s.volume !== undefined) {
          updatePayload.volume = Math.max(0, Math.min(2, s.volume));
        }

        // Reminder Trigger: in milliseconds, default 10000 (10 seconds)
        if (s.reminderMessageFrequency && s.reminderMessageFrequency.seconds) {
          updatePayload.reminder_trigger_ms =
            s.reminderMessageFrequency.seconds * 1000;
        }

        // Map reminder max count (times) to Retell API
        if (
          s.reminderMessageFrequency &&
          s.reminderMessageFrequency.times !== undefined
        ) {
          const rawTimes = Number(s.reminderMessageFrequency.times);
          const normalizedTimes = Number.isFinite(rawTimes)
            ? Math.max(0, Math.floor(rawTimes))
            : undefined;
          if (normalizedTimes !== undefined) {
            updatePayload.reminder_max_count = normalizedTimes;
          }
        }

        // Background Sound - Supported by Retell API
        if (s.backgroundSound !== undefined) {
          updatePayload.ambient_sound =
            s.backgroundSound === "none" ? null : s.backgroundSound;
        }

        // Ambient Sound Volume - Supported by Retell API
        if (s.ambientSoundVolume !== undefined) {
          updatePayload.ambient_sound_volume = Math.max(
            0,
            Math.min(2, s.ambientSoundVolume)
          );
        }

        // Speech Normalization - Supported by Retell API
        if (s.enableSpeechNormalization !== undefined) {
          updatePayload.normalize_for_speech = s.enableSpeechNormalization;
        }
      }

      // Handle LLM configuration updates
      let llmUpdateRequired = false;
      const llmUpdateData = {};

      if (data.model) llmUpdateData.model = data.model;
      if (data.temperature !== undefined)
        llmUpdateData.model_temperature = data.temperature;
      // Note: max_tokens is not supported by Retell API - removed

      // Handle welcome message configuration
      if (data.welcomeMessageConfig !== undefined) {
        const welcomeConfig = data.welcomeMessageConfig;

        // Update start_speaker
        if (welcomeConfig.startSpeaker) {
          llmUpdateData.start_speaker = welcomeConfig.startSpeaker;
        }

        // Handle begin_message based on message type
        if (welcomeConfig.welcomeMessageType === "static") {
          // Set static message
          const staticMessage =
            welcomeConfig.welcomeMessage || data.firstMessage || "";
          // Always set begin_message for static (even if empty, which means wait for user)
          llmUpdateData.begin_message = staticMessage;
        } else if (welcomeConfig.welcomeMessageType === "dynamic") {
          // For dynamic, explicitly set to null to clear/remove begin_message
          // This tells Retell to generate dynamically from prompt
          llmUpdateData.begin_message = null;
        }

        // Update begin_after_user_silence_ms only if user speaks first
        if (
          welcomeConfig.startSpeaker === "user" &&
          welcomeConfig.beginAfterUserSilenceMs !== undefined
        ) {
          llmUpdateData.begin_after_user_silence_ms =
            welcomeConfig.beginAfterUserSilenceMs;
        } else if (welcomeConfig.startSpeaker === "agent") {
          // Clear silence timeout if switching to agent-first
          llmUpdateData.begin_after_user_silence_ms = null;
        }
      } else if (data.firstMessage !== undefined) {
        // Backward compatibility: if firstMessage is provided but no welcomeMessageConfig
        llmUpdateData.begin_message = data.firstMessage || "";
      }

      if (data.systemPrompt !== undefined)
        llmUpdateData.general_prompt = data.systemPrompt;
      console.log("The data coming is ", data);

      if (data.voiceId !== undefined) updatePayload.voice_id = data.voiceId;

      if (data.postCallAnalysis !== undefined) {
        const sanitized = stripGhlMetadata(data.postCallAnalysis);
        if (sanitized !== undefined) {
          updatePayload.post_call_analysis_data = sanitized;
        } else {
          updatePayload.post_call_analysis_data = data.postCallAnalysis;
        }
      }

      // Handle tool updates - convert database tools to Retell format
      if (data.toolIds !== undefined) {
        // Always update general_tools when toolIds is provided, even if empty
        const generalTools = tools.map((tool) => ({
          type: "custom",
          name: tool.name,
          url: tool.url,
          description: tool.description,
          speak_during_execution: tool.speak_during_execution,
          speak_after_execution: tool.speak_after_execution,
          parameters: tool.parameters,
          execution_message_description: tool.execution_message_description,
          timeout_ms: tool.timeout_ms,
        }));

        llmUpdateData.general_tools = generalTools; // This can be empty array to remove all tools
        llmUpdateRequired = true;

        console.log(
          `Updating LLM with ${generalTools.length} tools:`,
          generalTools.map((t) => t.name)
        );
      }

      // Handle knowledge base updates
      if (data.knowledgeBaseIds !== undefined) {
        llmUpdateData.knowledge_base_ids = data.knowledgeBaseIds;
        llmUpdateRequired = true;
      }

      if (Object.keys(llmUpdateData).length > 0) {
        const llmId = existingAgent.response_engine?.llm_id;
        if (!llmId) throw new Error("Agent LLM configuration not found");

        await this.retellClient.llm.update(llmId, llmUpdateData);
        llmUpdateRequired = true;
      }

      // Apply agent updates if any fields changed
      if (Object.keys(updatePayload).length > 0) {
        await this.retellClient.agent.update(id, updatePayload);
      }

      // Return updated agent details
      const updatedAgent = await this.retellClient.agent.retrieve(id);
      return {
        success: true,
        data: {
          id: updatedAgent.agent_id,
          ...(llmUpdateRequired && { modelConfig: llmUpdateData }),
          ...updatedAgent,
        },
      };
    } catch (error) {
      console.error("Update failed:", error);
      return {
        success: false,
        error: error.response?.data || error.message,
      };
    }
  }

  async deleteAgent(id) {
    try {
      // Step 1: Fetch the agent to get the linked LLM ID
      const agent = await this.retellClient.agent.retrieve(id);
      if (!agent) {
        return { success: false, error: "Agent not found" };
      }

      const llmId = agent.response_engine?.llm_id;
      if (!llmId) {
        return { success: false, error: "Associated LLM not found for agent" };
      }

      // Step 2: Delete the agent
      await this.retellClient.agent.delete(id);

      // Step 3: Delete the associated LLM model
      await this.retellClient.llm.delete(llmId);

      return {
        success: true,
        message: "Agent and associated LLM deleted successfully",
      };
    } catch (error) {
      console.error("Error deleting agent and LLM:", error);
      return {
        success: false,
        error: error?.response?.data || error.message || error,
      };
    }
  }

  async updateAgentsWithFunction(toolId, userId) {
    try {
      // 1. Find all agents using this function
      const linkedAgents = await Agent.find({
        toolIds: toolId,
        createdBy: userId,
        provider: "retell",
        isActive: true,
      });

      if (linkedAgents.length === 0) {
        return {
          success: true,
          message: "No agents found using this function",
          results: [],
        };
      }

      // 2. Update each agent's LLM
      const results = [];
      for (const agent of linkedAgents) {
        try {
          // Get all current tools for this agent
          const agentTools = await Tool.find({
            toolId: { $in: agent.toolIds },
            createdBy: userId,
            provider: "retell",
            isActive: true,
          });

          // Update agent with current tools (triggers LLM update)
          const updateResult = await this.updateAgent(
            agent.agentId,
            {
              toolIds: agent.toolIds, // Same toolIds, but with updated function data
            },
            agentTools
          );

          results.push({
            agentId: agent.agentId,
            agentName: agent.displayName,
            success: updateResult.success,
            error: updateResult.error,
          });
        } catch (error) {
          results.push({
            agentId: agent.agentId,
            agentName: agent.displayName,
            success: false,
            error: error.message,
          });
        }
      }

      const successCount = results.filter((r) => r.success).length;
      const totalCount = results.length;

      return {
        success: true,
        results,
        message: `Updated ${successCount}/${totalCount} agents successfully`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

module.exports = RetellAIAgentsAdapter;
