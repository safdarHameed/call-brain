import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CreateAgentRequest,
  SpeechSettings,
  StartSpeakingPlan,
  StopSpeakingPlan,
} from "@/types/agents";
import { AGENT_DEFAULTS } from "@/constants/agentDefaults";
import { X, Plus } from "lucide-react";
import { useState } from "react";

interface SpeechSettingsFormProps {
  formData: CreateAgentRequest;
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
  selectedProvider?: "retell" | "vapi";
}

export function SpeechSettingsForm({
  formData,
  onFieldChange,
  selectedProvider,
}: SpeechSettingsFormProps) {
  const speechSettings =
    formData.speechSettings || AGENT_DEFAULTS.SPEECH_SETTINGS;

  const updateSpeechSetting = (field: keyof SpeechSettings, value: any) => {
    onFieldChange("speechSettings", {
      ...speechSettings,
      [field]: value,
    });
  };

  const updateReminderFrequency = (
    field: "seconds" | "times",
    value: number
  ) => {
    onFieldChange("speechSettings", {
      ...speechSettings,
      reminderMessageFrequency: {
        ...speechSettings.reminderMessageFrequency,
        [field]: value,
      },
    });
  };

  const addBackchannelWord = () => {
    const newWords = [...speechSettings.backchannelWords, ""];
    updateSpeechSetting("backchannelWords", newWords);
  };

  const updateBackchannelWord = (index: number, value: string) => {
    const newWords = [...speechSettings.backchannelWords];
    newWords[index] = value;
    updateSpeechSetting("backchannelWords", newWords);
  };

  const removeBackchannelWord = (index: number) => {
    const newWords = speechSettings.backchannelWords.filter(
      (_, i) => i !== index
    );
    updateSpeechSetting("backchannelWords", newWords);
  };

  const backgroundSoundOptions = [
    { value: "none", label: "None" },
    { value: "call-center", label: "Call Center" },
    { value: "coffee-shop", label: "Coffee Shop" },
    { value: "convention-hall", label: "Convention Hall" },
    { value: "summer-outdoor", label: "Summer Outdoor" },
    { value: "mountain-outdoor", label: "Mountain Outdoor" },
    { value: "static-noise", label: "Static Noise" },
  ];

  return (
    <div className="space-y-6">
      {/* Retell-specific Speech Settings */}
      {selectedProvider === "retell" && (
        <>
      {/* Background Sound */}
      <div className="space-y-2">
        <Label htmlFor="backgroundSound">Background Sound</Label>
        <Select
          value={speechSettings.backgroundSound}
          onValueChange={(value) =>
            updateSpeechSetting("backgroundSound", value)
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Select background sound" />
          </SelectTrigger>
          <SelectContent>
            {backgroundSoundOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-gray-500">
          Add ambient sound to make calls feel more natural
        </p>
      </div>

      {/* Ambient Sound Volume - Only show if background sound is selected */}
      {speechSettings.backgroundSound !== "none" && (
        <div className="space-y-2">
          <Label htmlFor="ambientSoundVolume">
            Ambient Sound Volume:{" "}
            {Math.round((speechSettings.ambientSoundVolume || 1) * 100)}%
          </Label>
          <Input
            type="range"
            min="0"
            max="2"
            step="0.1"
            value={speechSettings.ambientSoundVolume || 1}
            onChange={(e) =>
              updateSpeechSetting(
                "ambientSoundVolume",
                parseFloat(e.target.value)
              )
            }
            className="w-full"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>Quieter (0%)</span>
            <span>Louder (200%)</span>
          </div>
          <p className="text-xs text-gray-500">
            Control the volume of the background ambient sound
          </p>
        </div>
      )}

      {/* Responsiveness */}
      <div className="space-y-2">
        <Label htmlFor="responsiveness">
          Responsiveness: {speechSettings.responsiveness}/10
        </Label>
        <Input
          type="range"
          min="1"
          max="10"
          value={speechSettings.responsiveness}
          onChange={(e) =>
            updateSpeechSetting("responsiveness", parseInt(e.target.value))
          }
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500">
          <span>Slower (1)</span>
          <span>Faster (10)</span>
        </div>
        <p className="text-xs text-gray-500">
          Control how fast the agent responds after users finish speaking. Lower
          values are good for elderly users.
        </p>
      </div>

      {/* Interruption Sensitivity */}
      <div className="space-y-2">
        <Label htmlFor="interruptionSensitivity">
          Interruption Sensitivity: {speechSettings.interruptionSensitivity}/10
        </Label>
        <Input
          type="range"
          min="1"
          max="10"
          value={speechSettings.interruptionSensitivity}
          onChange={(e) =>
            updateSpeechSetting(
              "interruptionSensitivity",
              parseInt(e.target.value)
            )
          }
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500">
          <span>Less Sensitive (1)</span>
          <span>More Sensitive (10)</span>
        </div>
        <p className="text-xs text-gray-500">
          Control how easily users can interrupt the agent. Lower values are
          more resilient to background noise.
        </p>
      </div>

      {/* Enable Backchanneling */}
      <div className="flex items-center space-x-2">
        <Checkbox
          id="enableBackchanneling"
          checked={speechSettings.enableBackchanneling}
          onChange={(checked) => {
            updateSpeechSetting("enableBackchanneling", checked);
          }}
        />
        <Label htmlFor="enableBackchanneling">Enable Backchanneling</Label>
      </div>
      <p className="text-xs text-gray-500 ml-6">
        Allow agent to use affirmations like "yeah" or "uh-huh" during
        conversations
      </p>

      {/* Backchannel Frequency - only show if backchanneling is enabled */}
      {speechSettings.enableBackchanneling && (
        <div className="space-y-2 ml-6">
          <Label htmlFor="backchannelFrequency">
            Backchannel Frequency:{" "}
            {Math.round(speechSettings.backchannelFrequency * 100)}%
          </Label>
          <Input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={speechSettings.backchannelFrequency}
            onChange={(e) =>
              updateSpeechSetting(
                "backchannelFrequency",
                parseFloat(e.target.value)
              )
            }
            className="w-full"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>Less Frequent (0%)</span>
            <span>More Frequent (100%)</span>
          </div>
        </div>
      )}

      {/* Custom Backchannel Words - only show if backchanneling is enabled */}
      {speechSettings.enableBackchanneling && (
        <div className="space-y-2 ml-6">
          <Label>Custom Backchannel Words</Label>
          <div className="space-y-2">
            {speechSettings.backchannelWords.map((word, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Input
                  value={word}
                  onChange={(e) => updateBackchannelWord(index, e.target.value)}
                  placeholder="Enter backchannel word"
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeBackchannelWord(index)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addBackchannelWord}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Backchannel Word
            </Button>
          </div>
          <p className="text-xs text-gray-500">
            Custom words for backchanneling (e.g., "yeah", "uh-huh", "got it").
            Leave empty to use defaults.
          </p>
        </div>
      )}

      {/* Voice Speed */}
      <div className="space-y-2">
        <Label htmlFor="voiceSpeed">
          Voice Speed: {speechSettings.voiceSpeed}x
        </Label>
        <Input
          type="range"
          min="0.5"
          max="2"
          step="0.1"
          value={speechSettings.voiceSpeed}
          onChange={(e) =>
            updateSpeechSetting("voiceSpeed", parseFloat(e.target.value))
          }
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500">
          <span>Slower (0.5x)</span>
          <span>Faster (2x)</span>
        </div>
      </div>

      {/* Volume */}
      <div className="space-y-2">
        <Label htmlFor="volume">
          Volume: {Math.round(speechSettings.volume * 100)}%
        </Label>
        <Input
          type="range"
          min="0"
          max="2"
          step="0.1"
          value={speechSettings.volume}
          onChange={(e) =>
            updateSpeechSetting("volume", parseFloat(e.target.value))
          }
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500">
          <span>Quieter (0%)</span>
          <span>Louder (200%)</span>
        </div>
      </div>

      {/* Enable Speech Normalization */}
      <div className="flex items-center space-x-2">
        <Checkbox
          id="enableSpeechNormalization"
          checked={speechSettings.enableSpeechNormalization}
          onChange={(checked) =>
            updateSpeechSetting("enableSpeechNormalization", checked)
          }
        />
        <Label htmlFor="enableSpeechNormalization">
          Enable Speech Normalization
        </Label>
      </div>
      <p className="text-xs text-gray-500 ml-6">
        Convert text elements like numbers, currency, and dates into human-like
        spoken forms for more consistent speech synthesis
      </p>

      {/* Reminder Message Frequency */}
      <div className="space-y-4">
        <Label>Reminder Message Frequency</Label>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="reminderSeconds">Every (seconds)</Label>
            <Input
              type="number"
              min="5"
              max="300"
              value={speechSettings.reminderMessageFrequency.seconds}
              onChange={(e) =>
                updateReminderFrequency("seconds", parseInt(e.target.value))
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="reminderTimes">Number of times</Label>
            <Input
              type="number"
              min="1"
              max="5"
              value={speechSettings.reminderMessageFrequency.times}
              onChange={(e) =>
                updateReminderFrequency("times", parseInt(e.target.value))
              }
            />
          </div>
        </div>
        <p className="text-xs text-gray-500">
          How often the agent sends reminder messages when the user is silent
        </p>
      </div>
        </>
      )}

      {/* VAPI-specific Speech Plans */}
      {selectedProvider === "vapi" && (
        <>
          <div className="border-t pt-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Start Speaking Plan
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Control when your assistant starts speaking after the customer
              finishes or pauses
            </p>

            {/* Wait Seconds */}
            <div className="space-y-2 mb-4">
              <Label htmlFor="waitSeconds">
                Wait Time Before Speaking (seconds)
              </Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={
                  formData.startSpeakingPlan?.waitSeconds ??
                  AGENT_DEFAULTS.VAPI.START_SPEAKING_PLAN.waitSeconds
                }
                onChange={(e) => {
                  const value = parseFloat(e.target.value) || 0.4;
                  onFieldChange("startSpeakingPlan", {
                    ...formData.startSpeakingPlan,
                    waitSeconds: value,
                  });
                }}
              />
              <p className="text-xs text-gray-500">
                How long the assistant waits before speaking after the customer
                finishes (default: 0.4 seconds)
              </p>
            </div>

            {/* Smart Endpointing Plan */}
            <div className="space-y-2 mb-4">
              <Label htmlFor="smartEndpointingProvider">
                Smart Endpointing Provider
              </Label>
              <Select
                value={
                  formData.startSpeakingPlan?.smartEndpointingPlan?.provider ??
                  "off"
                }
                onValueChange={(value) => {
                  onFieldChange("startSpeakingPlan", {
                    ...formData.startSpeakingPlan,
                    smartEndpointingPlan: {
                      ...formData.startSpeakingPlan?.smartEndpointingPlan,
                      provider: value as any,
                    },
                  });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="off">Off</SelectItem>
                  <SelectItem value="livekit">LiveKit (Recommended for English)</SelectItem>
                  <SelectItem value="vapi">Vapi (Recommended for non-English)</SelectItem>
                  <SelectItem value="krisp">Krisp (Audio-based)</SelectItem>
                  <SelectItem value="deepgram-flux">Deepgram Flux</SelectItem>
                  <SelectItem value="assembly">Assembly</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500">
                Advanced processing to detect when the customer has truly finished
                speaking
              </p>
            </div>

            {/* LiveKit Wait Function */}
            {formData.startSpeakingPlan?.smartEndpointingPlan?.provider ===
              "livekit" && (
              <div className="space-y-2 mb-4">
                <Label htmlFor="waitFunction">
                  Wait Function (e.g., "200 + 8000 * x")
                </Label>
                <Input
                  type="text"
                  value={
                    formData.startSpeakingPlan?.smartEndpointingPlan
                      ?.waitFunction ?? "200 + 8000 * x"
                  }
                  onChange={(e) => {
                    onFieldChange("startSpeakingPlan", {
                      ...formData.startSpeakingPlan,
                      smartEndpointingPlan: {
                        ...formData.startSpeakingPlan?.smartEndpointingPlan,
                        waitFunction: e.target.value,
                      },
                    });
                  }}
                />
                <p className="text-xs text-gray-500">
                  Maps probabilities (0-1) to milliseconds of wait time
                </p>
              </div>
            )}

            {/* Krisp Threshold */}
            {formData.startSpeakingPlan?.smartEndpointingPlan?.provider ===
              "krisp" && (
              <div className="space-y-2 mb-4">
                <Label htmlFor="krispThreshold">Threshold (0-1)</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="1"
                  value={
                    formData.startSpeakingPlan?.smartEndpointingPlan
                      ?.threshold ?? 0.5
                  }
                  onChange={(e) => {
                    const value = parseFloat(e.target.value) || 0.5;
                    onFieldChange("startSpeakingPlan", {
                      ...formData.startSpeakingPlan,
                      smartEndpointingPlan: {
                        ...formData.startSpeakingPlan?.smartEndpointingPlan,
                        threshold: value,
                      },
                    });
                  }}
                />
                <p className="text-xs text-gray-500">
                  Lower values for snappier conversations, higher for more
                  conservative detection
                </p>
              </div>
            )}
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Stop Speaking Plan
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Control when your assistant stops talking after detecting customer
              speech
            </p>

            {/* Num Words */}
            <div className="space-y-2 mb-4">
              <Label htmlFor="numWords">Words to Stop Speaking</Label>
              <Input
                type="number"
                min="0"
                max="10"
                value={
                  formData.stopSpeakingPlan?.numWords ??
                  AGENT_DEFAULTS.VAPI.STOP_SPEAKING_PLAN.numWords
                }
                onChange={(e) => {
                  const value = parseInt(e.target.value) || 0;
                  onFieldChange("stopSpeakingPlan", {
                    ...formData.stopSpeakingPlan,
                    numWords: value,
                  });
                }}
              />
              <p className="text-xs text-gray-500">
                Number of words the customer needs to say before the assistant
                stops (0 = immediate reaction)
              </p>
            </div>

            {/* Voice Seconds */}
            <div className="space-y-2 mb-4">
              <Label htmlFor="voiceSeconds">
                Voice Activity Detection (seconds)
              </Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                max="2"
                value={
                  formData.stopSpeakingPlan?.voiceSeconds ??
                  AGENT_DEFAULTS.VAPI.STOP_SPEAKING_PLAN.voiceSeconds
                }
                onChange={(e) => {
                  const value = parseFloat(e.target.value) || 0.2;
                  onFieldChange("stopSpeakingPlan", {
                    ...formData.stopSpeakingPlan,
                    voiceSeconds: value,
                  });
                }}
              />
              <p className="text-xs text-gray-500">
                How long the customer needs to be speaking before the assistant
                stops (default: 0.2 seconds)
              </p>
            </div>

            {/* Backoff Seconds */}
            <div className="space-y-2 mb-4">
              <Label htmlFor="backoffSeconds">
                Pause Before Resuming (seconds)
              </Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={
                  formData.stopSpeakingPlan?.backoffSeconds ??
                  AGENT_DEFAULTS.VAPI.STOP_SPEAKING_PLAN.backoffSeconds
                }
                onChange={(e) => {
                  const value = parseFloat(e.target.value) || 1;
                  onFieldChange("stopSpeakingPlan", {
                    ...formData.stopSpeakingPlan,
                    backoffSeconds: value,
                  });
                }}
              />
              <p className="text-xs text-gray-500">
                How long the assistant waits before starting to talk again after
                being interrupted (default: 1 second)
              </p>
            </div>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Interruption & Acknowledgement Phrases
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Configure phrases that trigger immediate interruption or should be
              ignored
            </p>

            {/* Interruption Phrases */}
            <div className="space-y-2 mb-4">
              <Label>Interruption Phrases</Label>
              <div className="flex flex-wrap gap-2 mb-2">
                {(formData.interruptionPhrases || []).map((phrase, index) => (
                  <Badge key={index} variant="secondary" className="flex items-center gap-1">
                    {phrase}
                    <button
                      type="button"
                      onClick={() => {
                        const newPhrases = [
                          ...(formData.interruptionPhrases || []),
                        ];
                        newPhrases.splice(index, 1);
                        onFieldChange("interruptionPhrases", newPhrases);
                      }}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder="e.g., wait, hold on, stop"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        onFieldChange("interruptionPhrases", [
                          ...(formData.interruptionPhrases || []),
                          value,
                        ]);
                        e.currentTarget.value = "";
                      }
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const input = document.querySelector(
                      'input[placeholder*="wait, hold on"]'
                    ) as HTMLInputElement;
                    if (input?.value.trim()) {
                      onFieldChange("interruptionPhrases", [
                        ...(formData.interruptionPhrases || []),
                        input.value.trim(),
                      ]);
                      input.value = "";
                    }
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-gray-500">
                Phrases that trigger immediate interruption
              </p>
            </div>

            {/* Acknowledgement Phrases */}
            <div className="space-y-2">
              <Label>Acknowledgement Phrases</Label>
              <div className="flex flex-wrap gap-2 mb-2">
                {(formData.acknowledgementPhrases || []).map(
                  (phrase, index) => (
                    <Badge
                      key={index}
                      variant="secondary"
                      className="flex items-center gap-1"
                    >
                      {phrase}
                      <button
                        type="button"
                        onClick={() => {
                          const newPhrases = [
                            ...(formData.acknowledgementPhrases || []),
                          ];
                          newPhrases.splice(index, 1);
                          onFieldChange("acknowledgementPhrases", newPhrases);
                        }}
                        className="ml-1 hover:text-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  )
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder="e.g., mm-hmm, okay, right, yes"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        onFieldChange("acknowledgementPhrases", [
                          ...(formData.acknowledgementPhrases || []),
                          value,
                        ]);
                        e.currentTarget.value = "";
                      }
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const input = document.querySelector(
                      'input[placeholder*="mm-hmm"]'
                    ) as HTMLInputElement;
                    if (input?.value.trim()) {
                      onFieldChange("acknowledgementPhrases", [
                        ...(formData.acknowledgementPhrases || []),
                        input.value.trim(),
                      ]);
                      input.value = "";
                    }
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-gray-500">
                Phrases that should be ignored (backchanneling)
              </p>
            </div>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Call Timeout Settings
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Configure when calls should automatically end
            </p>

            {/* Silence Timeout */}
            <div className="space-y-2 mb-4">
              <Label htmlFor="silenceTimeoutSeconds">
                Silence Timeout (seconds)
              </Label>
              <Input
                type="number"
                min="0"
                max="600"
                value={formData.silenceTimeoutSeconds ?? ""}
                onChange={(e) => {
                  const value = e.target.value === "" ? undefined : parseInt(e.target.value);
                  onFieldChange("silenceTimeoutSeconds", value);
                }}
                placeholder="e.g., 30"
              />
              <p className="text-xs text-gray-500">
                How many seconds of silence before the call is automatically
                ended due to inactivity. Leave empty to disable.
              </p>
            </div>

            {/* Max Duration */}
            <div className="space-y-2">
              <Label htmlFor="maxDurationSeconds">
                Maximum Call Duration (seconds)
              </Label>
              <Input
                type="number"
                min="0"
                max="7200"
                value={formData.maxDurationSeconds ?? ""}
                onChange={(e) => {
                  const value = e.target.value === "" ? undefined : parseInt(e.target.value);
                  onFieldChange("maxDurationSeconds", value);
                }}
                placeholder="e.g., 600"
              />
              <p className="text-xs text-gray-500">
                The maximum length of a call in seconds. Leave empty to disable.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
