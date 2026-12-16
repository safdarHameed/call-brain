import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreateAgentRequest } from "@/types/agents";
import { useSupportedModels } from "@/hooks/api/useModels";
import { useClientAgencyInfo } from "@/hooks/api/useClientAgencyInfo";
import { useMemo, useState, useEffect } from "react";

interface VoiceConfigFormProps {
  formData: CreateAgentRequest;
  selectedProvider?: "retell" | "vapi";
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
}

export function VoiceConfigForm({
  formData,
  selectedProvider,
  onFieldChange,
}: VoiceConfigFormProps) {
  // Get voice data from the API
  const { data: modelsData } = useSupportedModels();
  console.log(modelsData);
  console.log(formData);

  // Get agency info to check if ElevenLabs is enabled
  const { data: agencyInfo } = useClientAgencyInfo();

  // State for custom voice ID checkbox
  const [useCustomVoiceId, setUseCustomVoiceId] = useState(false);
  
  console.log(agencyInfo);

  // Voice provider options - use from API if available, otherwise fallback to hardcoded
  const voiceProviders = useMemo(() => {
    // If we have voiceProviders from API (for Retell), use them directly
    if (modelsData?.data?.voiceProviders && modelsData.data.voiceProviders.length > 0) {
      return modelsData.data.voiceProviders;
    }

    // Fallback for Vapi or when API data is not available
    const providers = [{ value: "platform", label: "Platform" }];

    // Only add Premium option if ElevenLabs is enabled
    if (agencyInfo?.data?.agency?.selectedProvider === 'retell' || agencyInfo?.data?.agency?.elevenLabsEnabled) {
      providers.push({ value: "premium", label: "11Labs" });
    }

    return providers;
  }, [modelsData, agencyInfo]);

  // Get available voices based on selected provider
  const availableVoices = useMemo((): string[] => {
    if (!modelsData?.data?.voices) return [];

    // formData.voiceProvider contains the provider value (e.g., "openai", "elevenlabs", "platform", etc.)
    const providerKey = formData.voiceProvider || "platform";

    return modelsData.data.voices[providerKey] || [];
  }, [modelsData, formData.voiceProvider]);

  // Handle voice provider change
  const handleVoiceProviderChange = (provider: string) => {
    // For Retell, use provider value directly (openai, elevenlabs, etc.)
    // For Vapi, map legacy values
    let backendProvider = provider;
    if (provider === "premium") {
      backendProvider = "11labs"; // Legacy mapping for Vapi
    } else if (provider === "platform" && !modelsData?.data?.voiceProviders) {
      // Only use "platform" if we don't have API voiceProviders (Vapi case)
      backendProvider = "platform";
    }
    
    onFieldChange("voiceProvider", backendProvider);
    // Clear voice ID when provider changes
    onFieldChange("voiceId", "");
    // Reset custom voice ID checkbox when switching away from Premium/11labs
    if (provider !== "premium" && provider !== "11labs" && provider !== "elevenlabs") {
      setUseCustomVoiceId(false);
    }
  };

  // Set default voice provider if not set
  useEffect(() => {
    if (!formData.voiceProvider) {
      // Default to first available voice provider, or "platform" as fallback
      const defaultProvider = modelsData?.data?.voiceProviders?.[0]?.value || "platform";
      onFieldChange("voiceProvider", defaultProvider);
    }
  }, [formData.voiceProvider, modelsData, onFieldChange]);

  const handleCustomVoiceToggle = (checked: boolean) => {
    setUseCustomVoiceId(checked);
    if (checked) {
      // Clear the current voice ID when switching to custom mode
      onFieldChange("voiceId", "");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      {/* Voice Provider Selection */}
      <div className="space-y-2">
        <Label htmlFor="voiceProvider">Voice Provider</Label>
        <Select
          value={formData.voiceProvider || "platform"}
          onValueChange={handleVoiceProviderChange}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select voice provider" />
          </SelectTrigger>
          <SelectContent>
            {voiceProviders.map((provider) => (
              <SelectItem key={provider.value} value={provider.value}>
                {provider.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Voice Selection */}
      <div className="space-y-2">
        <Label htmlFor="voiceId">Voice</Label>

        {/* Voice Selection - Only show if NOT using custom voice ID */}
        {!useCustomVoiceId && (
          <Select
            value={formData.voiceId}
            onValueChange={(value: string) => onFieldChange("voiceId", value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select voice" />
            </SelectTrigger>
            <SelectContent>
              {availableVoices.map((voice) => (
                <SelectItem key={voice} value={voice}>
                  {voice}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Custom Voice ID Input - Only show if using custom voice ID */}
        {useCustomVoiceId && (
          <Input
            id="customVoiceId"
            type="text"
            placeholder="Enter custom voice ID"
            value={formData.voiceId}
            onChange={(e) => onFieldChange("voiceId", e.target.value)}
            className="w-full"
          />
        )}

        {/* Custom Voice ID Checkbox - Only show for ElevenLabs provider */}
        {(formData.voiceProvider === "11labs" || formData.voiceProvider === "elevenlabs" || formData.voiceProvider === "premium") && (
          <div className="flex items-center space-x-2 mt-3">
            <input
              type="checkbox"
              id="useCustomVoiceId"
              checked={useCustomVoiceId}
              onChange={(e) => handleCustomVoiceToggle(e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <Label
              htmlFor="useCustomVoiceId"
              className="text-sm font-medium text-gray-700"
            >
              Add Voice ID Manually
            </Label>
          </div>
        )}
      </div>

      {/* VAPI Additional Voice Configuration */}
      {selectedProvider === "vapi" && (
        <div className="border-t pt-6 space-y-6">
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Additional Configuration
            </h3>
            <p className="text-sm text-gray-600">
              Configure additional settings for the voice of your assistant
            </p>
          </div>

          {/* Background Sound */}
          <div className="space-y-2">
            <Label htmlFor="backgroundSound">Background Sound</Label>
            <Select
              value={formData.backgroundSound || "off"}
              onValueChange={(value) =>
                onFieldChange("backgroundSound", value)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select background sound" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">Off</SelectItem>
                <SelectItem value="office">Office</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500">
              Predefined background sound preset. Default for phone calls is
              "office" and default for web calls is "off".
            </p>
          </div>

          {/* Background Sound URL */}
          <div className="space-y-2">
            <Label htmlFor="backgroundSoundUrl">Background Sound URL</Label>
            <Input
              id="backgroundSoundUrl"
              type="url"
              placeholder="https://example.com/sound.mp3"
              value={formData.backgroundSoundUrl || ""}
              onChange={(e) =>
                onFieldChange("backgroundSoundUrl", e.target.value)
              }
            />
            <p className="text-xs text-gray-500">
              Optional: Provide a custom background sound URL. If provided, this
              will override the Background Sound preset above.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
