const CredentialService = require("../services/credentialService");
const AppError = require("../utils/AppError");
const { SUPPORTED_MODELS, SUPPORTED_VOICES } = require("../constants/models"); // ✅ Import from constants
const Retell = require("retell-sdk");

exports.getSupportedModels = async (req, res, next) => {
  try {
    // Get the agency's selected provider to filter models
    let credentials;
    let selectedProvider;

    try {
      credentials = await CredentialService.getAIProviderCredentials(
        req.user.id
      );
      selectedProvider = credentials.provider;
    } catch (error) {
      // If credentials are not configured, treat as no provider
      selectedProvider = null;
      credentials = null;
    }

    // If no provider is configured, return all models
    if (!selectedProvider) {
      // Extract unique voice providers from all AI providers
      const allVoiceProviders = new Set();
      Object.values(SUPPORTED_VOICES).forEach((providerVoices) => {
        Object.keys(providerVoices).forEach((voiceProvider) => {
          allVoiceProviders.add(voiceProvider);
        });
      });

      return res.json({
        success: true,
        data: {
          models: SUPPORTED_MODELS,
          providers: Object.keys(SUPPORTED_MODELS),
          voices: SUPPORTED_VOICES,
          voiceProviders: Array.from(allVoiceProviders).map((p) => ({
            value: p,
            label:
              p === "11labs" ? "ElevenLabs" : p === "platform" ? "Platform" : p,
          })),
        },
      });
    }

    // Check if the selected provider is supported
    if (!SUPPORTED_MODELS[selectedProvider]) {
      return next(
        new AppError(`Provider '${selectedProvider}' not supported`, 400)
      );
    }

    // Get models for the agency's selected provider
    const providerModels = SUPPORTED_MODELS[selectedProvider];
    const modelProviders = Object.keys(providerModels);

    // Get voices for the agency's selected provider
    let providerVoices = {};
    let voiceProviders = [];

    if (selectedProvider === "retell" && credentials?.apiKey) {
      // For Retell, fetch voices dynamically from API
      try {
        const retellClient = new Retell({ apiKey: credentials.apiKey });
        const retellVoices = await retellClient.voice.list();
        console.log("retellVoices", retellVoices);

        // Group voices by their actual provider name from Retell API
        // Retell API returns provider as "elevenlabs", "openai", "deepgram", "cartesia", "minimax"
        const voicesByProvider = {};

        retellVoices.forEach((voice) => {
          const voiceId = voice.voice_id;
          const provider = voice.provider;

          // Initialize provider array if it doesn't exist
          if (!voicesByProvider[provider]) {
            voicesByProvider[provider] = [];
          }

          // Add voice to the appropriate provider group
          voicesByProvider[provider].push(voiceId);
        });

        providerVoices = voicesByProvider;
        voiceProviders = Object.keys(providerVoices).filter(
          (key) => providerVoices[key].length > 0
        );
      } catch (error) {
        console.error("Error fetching Retell voices:", error);
        // Fallback to hardcoded voices if API call fails
        providerVoices = SUPPORTED_VOICES[selectedProvider] || {};
        voiceProviders = Object.keys(providerVoices);
      }
    } else {
      // For Vapi, use hardcoded voices
      providerVoices = SUPPORTED_VOICES[selectedProvider] || {};
      voiceProviders = Object.keys(providerVoices);
    }

    return res.json({
      success: true,
      data: {
        provider: selectedProvider, // ✅ Use selectedProvider from credentials
        modelProviders: modelProviders.map((p) => ({
          value: p,
          label:
            p === "openai" ? "OpenAI" : p === "anthropic" ? "Anthropic" : p,
        })),
        models: providerModels, // ✅ Send all models for this provider
        voiceProviders: voiceProviders.map((p) => {
          // Map provider names to user-friendly labels
          const labelMap = {
            openai: "OpenAI",
            elevenlabs: "ElevenLabs",
            deepgram: "Deepgram",
            cartesia: "Cartesia",
            minimax: "Minimax",
            platform: "Platform",
            "11labs": "ElevenLabs",
          };
          return {
            value: p,
            label: labelMap[p] || p.charAt(0).toUpperCase() + p.slice(1),
          };
        }),
        voices: providerVoices, // ✅ Send all voices for this provider
      },
    });
  } catch (error) {
    console.error("Error fetching supported models:", error);
    return next(new AppError("Failed to fetch supported models", 500));
  }
};

// ✅ Remove the getModelsByProvider function - not needed anymore
