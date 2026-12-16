"use client";

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CreateAgentRequest, WelcomeMessageConfig } from "@/types/agents";
import { Info } from "lucide-react";

interface WelcomeMessageFormProps {
  formData: CreateAgentRequest;
  selectedProvider?: "retell" | "vapi";
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
}

export function WelcomeMessageForm({
  formData,
  selectedProvider,
  onFieldChange,
}: WelcomeMessageFormProps) {
  // Only show for Retell provider
  if (selectedProvider !== "retell") {
    return null;
  }

  const welcomeConfig: WelcomeMessageConfig = formData.welcomeMessageConfig || {
    startSpeaker: "agent",
    welcomeMessageType: "static",
    welcomeMessage: formData.firstMessage || "",
    beginAfterUserSilenceMs: undefined,
  };

  const handleWelcomeConfigChange = (
    field: keyof WelcomeMessageConfig,
    value: any
  ) => {
    const updatedConfig = {
      ...welcomeConfig,
      [field]: value,
    };

    // Reset silence timeout if switching to agent-first
    if (field === "startSpeaker" && value === "agent") {
      updatedConfig.beginAfterUserSilenceMs = undefined;
    }

    // If switching to dynamic, clear welcome message
    if (field === "welcomeMessageType" && value === "dynamic") {
      updatedConfig.welcomeMessage = "";
    }

    // If switching to static and no message exists, use firstMessage
    if (
      field === "welcomeMessageType" &&
      value === "static" &&
      !updatedConfig.welcomeMessage
    ) {
      updatedConfig.welcomeMessage = formData.firstMessage || "";
    }

    onFieldChange("welcomeMessageConfig", updatedConfig);
  };

  const isUserFirst = welcomeConfig.startSpeaker === "user";
  const isStaticMessage = welcomeConfig.welcomeMessageType === "static";

  return (
    <div className="space-y-6 border-t pt-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Welcome Message Configuration
        </h3>
        <p className="text-sm text-gray-600 mb-4">
          Configure who speaks first and what the AI says when starting a call
        </p>
      </div>

      {/* Who speaks first */}
      <div className="space-y-2">
        <Label htmlFor="startSpeaker">Who Speaks First</Label>
        <Select
          value={welcomeConfig.startSpeaker}
          onValueChange={(value: "user" | "agent") =>
            handleWelcomeConfigChange("startSpeaker", value)
          }
        >
          <SelectTrigger id="startSpeaker">
            <SelectValue placeholder="Select who speaks first" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="user">User speaks first</SelectItem>
            <SelectItem value="agent">AI speaks first</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-gray-500">
          {isUserFirst
            ? "The call will wait for the user to speak first"
            : "The AI will start speaking immediately when the call begins"}
        </p>
      </div>

      {/* AI starts speaking after silence (only when user speaks first) */}
      {isUserFirst && (
        <div className="space-y-3 border-l-2 border-gray-200 pl-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label
                htmlFor="aiAfterSilence"
                className="flex items-center gap-2"
              >
                AI starts speaking after silence
                <Info className="h-3 w-3 text-gray-400" />
              </Label>
              <p className="text-xs text-gray-500">
                Enable this to let the AI start speaking if the user remains
                silent
              </p>
            </div>
            <Switch
              id="aiAfterSilence"
              checked={!!welcomeConfig.beginAfterUserSilenceMs}
              onCheckedChange={(checked) => {
                handleWelcomeConfigChange(
                  "beginAfterUserSilenceMs",
                  checked ? 10000 : undefined
                );
              }}
            />
          </div>

          {welcomeConfig.beginAfterUserSilenceMs && (
            <div className="space-y-2">
              <Label htmlFor="silenceTime">Silence Time (seconds)</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="silenceTime"
                  type="number"
                  min="1"
                  max="60"
                  value={
                    welcomeConfig.beginAfterUserSilenceMs
                      ? Math.round(welcomeConfig.beginAfterUserSilenceMs / 1000)
                      : 10
                  }
                  onChange={(e) => {
                    const seconds = parseInt(e.target.value) || 10;
                    handleWelcomeConfigChange(
                      "beginAfterUserSilenceMs",
                      seconds * 1000
                    );
                  }}
                  className="w-24"
                />
                <span className="text-sm text-gray-600">seconds</span>
              </div>
              <p className="text-xs text-gray-500">
                The AI will start speaking after this many seconds of silence
              </p>
            </div>
          )}
        </div>
      )}

      {/* Message type */}
      <div className="space-y-2">
        <Label htmlFor="messageType">Message Type</Label>
        <Select
          value={welcomeConfig.welcomeMessageType}
          onValueChange={(value: "static" | "dynamic") =>
            handleWelcomeConfigChange("welcomeMessageType", value)
          }
        >
          <SelectTrigger id="messageType">
            <SelectValue placeholder="Select message type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="static">Static message</SelectItem>
            <SelectItem value="dynamic">Dynamic message</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-gray-500">
          {isStaticMessage
            ? "Use a fixed message that the AI will say"
            : "Let the AI generate a personalized message based on the system prompt"}
        </p>
      </div>

      {/* Static message input */}
      {isStaticMessage && (
        <div className="space-y-2">
          <Label htmlFor="welcomeMessage">Welcome Message</Label>
          <Textarea
            id="welcomeMessage"
            value={welcomeConfig.welcomeMessage || ""}
            onChange={(e) =>
              handleWelcomeConfigChange("welcomeMessage", e.target.value)
            }
            placeholder="Hello! How can I help you today?"
            rows={3}
          />
          <p className="text-xs text-gray-500">
            The exact message the AI will say when it starts speaking
          </p>
        </div>
      )}

      {/* Info box explaining the configuration */}
      <div className="rounded-md bg-blue-50 p-4 border border-blue-200">
        <div className="flex gap-2">
          <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-blue-900">
            <p className="font-medium">Configuration Summary:</p>
            <ul className="list-disc list-inside space-y-1 text-blue-800">
              <li>{isUserFirst ? "User" : "AI"} will speak first</li>
              {isUserFirst && welcomeConfig.beginAfterUserSilenceMs && (
                <li>
                  AI will start after{" "}
                  {Math.round(welcomeConfig.beginAfterUserSilenceMs / 1000)}{" "}
                  seconds of silence
                </li>
              )}
              <li>
                Using {isStaticMessage ? "static" : "dynamic"} message
                {isStaticMessage &&
                  welcomeConfig.welcomeMessage &&
                  `: "${welcomeConfig.welcomeMessage.substring(0, 50)}${
                    welcomeConfig.welcomeMessage.length > 50 ? "..." : ""
                  }"`}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
