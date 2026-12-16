import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Maximize2 } from "lucide-react";
import { CreateAgentRequest } from "@/types/agents";
import { FORM_VALIDATION } from "@/constants/agentDefaults";
import { useState, memo, useCallback, useEffect } from "react";

interface BasicConfigFormProps {
  formData: CreateAgentRequest;
  availableProviders: Array<{ value: string; label: string }>;
  availableModels: string[];
  selectedProvider: string;
  onProviderChange: (provider: "openai" | "anthropic") => void;
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
}

export const BasicConfigForm = memo(function BasicConfigForm({
  formData,
  availableProviders,
  availableModels,
  selectedProvider,
  onProviderChange,
  onFieldChange,
}: BasicConfigFormProps) {
  const [nameError, setNameError] = useState("");
  const [isSystemPromptModalOpen, setIsSystemPromptModalOpen] = useState(false);
  const [systemPromptValue, setSystemPromptValue] = useState(
    formData.systemPrompt || ""
  );

  // Sync modal value with form data when it changes externally
  useEffect(() => {
    if (!isSystemPromptModalOpen) {
      setSystemPromptValue(formData.systemPrompt || "");
    }
  }, [formData.systemPrompt, isSystemPromptModalOpen]);

  const handleNameChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      onFieldChange("name", value);

      // Basic validation
      if (value.length === 0) {
        setNameError("Agent name is required");
      } else if (value.length > FORM_VALIDATION.NAME_MAX_LENGTH) {
        setNameError(
          `Name must be ${FORM_VALIDATION.NAME_MAX_LENGTH} characters or less`
        );
      } else {
        setNameError("");
      }
    },
    [onFieldChange]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Agent Name *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={handleNameChange}
            placeholder="Customer Support Agent"
            maxLength={FORM_VALIDATION.NAME_MAX_LENGTH}
            required
            className={nameError ? "border-red-500" : ""}
          />
          {nameError && <p className="text-xs text-red-500">{nameError}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="provider">Model Provider *</Label>
          <Select
            value={formData.provider}
            onValueChange={(value: string) =>
              onProviderChange(value as "openai" | "anthropic")
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select model provider" />
            </SelectTrigger>
            <SelectContent>
              {availableProviders.map((provider) => (
                <SelectItem key={provider.value} value={provider.value}>
                  {provider.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-2">
          <Label htmlFor="model">AI Model *</Label>
          <Select
            value={formData.model}
            onValueChange={(value: string) => onFieldChange("model", value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select model" />
            </SelectTrigger>
            <SelectContent>
              {availableModels.map((model) => (
                <SelectItem key={model} value={model}>
                  {model}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="systemPrompt">System Prompt</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSystemPromptValue(formData.systemPrompt || "");
                setIsSystemPromptModalOpen(true);
              }}
              className="h-8 w-8 p-0"
              title="Open in full screen"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          </div>
          <Textarea
            id="systemPrompt"
            value={formData.systemPrompt || ""}
            onChange={(e) => onFieldChange("systemPrompt", e.target.value)}
            placeholder="You are a helpful assistant. Provide clear, concise, and accurate responses..."
            rows={6}
            className="resize-y min-h-[120px]"
          />
          <p className="text-xs text-gray-500">
            Define the AI's role, personality, and behavior guidelines
          </p>
          
          {/* Date Context Suggestion Banner */}
          {selectedProvider === "vapi" && (
            <div className="mt-3 p-4 bg-gray-50 border border-gray-200 rounded-lg flex items-start gap-4">
              {/* Icon */}
              <div className="shrink-0 w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                <span className="text-2xl">💡</span>
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 mb-1">
                  Using appointment booking functions?
                </p>
                <p className="text-sm text-gray-600">
                  Add the current date/time context to your system prompt for accurate scheduling. This helps the AI understand relative dates like "tomorrow" or "next week".
                </p>
              </div>
              
              {/* Button */}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="shrink-0 text-primary-600 hover:text-primary-700 hover:bg-primary-50"
                onClick={() => {
                  const DATE_CONTEXT = `\n\nCurrent Date and Time: {{now}}.\nUse this dynamic variable to know the current date time context.\n`;
                  const currentPrompt = formData.systemPrompt || "";
                  
                  // Only add if not already present
                  if (!currentPrompt.includes("{{now}}")) {
                    onFieldChange("systemPrompt", currentPrompt + DATE_CONTEXT);
                  }
                }}
                disabled={formData.systemPrompt?.includes("{{now}}")}
              >
                {formData.systemPrompt?.includes("{{now}}") ? "✓ Added" : "Add Context"}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Full-screen System Prompt Modal */}
      <Dialog open={isSystemPromptModalOpen} onOpenChange={setIsSystemPromptModalOpen}>
        <DialogContent className="max-w-[98vw] max-h-[98vh] w-[98vw] h-[98vh] flex flex-col p-6 m-0 translate-x-[-50%] translate-y-[-50%] left-[50%] top-[50%]">
          <DialogHeader>
            <DialogTitle>System Prompt</DialogTitle>
            <DialogDescription>
              Define the AI's role, personality, and behavior guidelines
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <Textarea
              value={systemPromptValue}
              onChange={(e) => setSystemPromptValue(e.target.value)}
              placeholder="You are a helpful assistant. Provide clear, concise, and accurate responses..."
              className="flex-1 resize-none font-mono text-sm overflow-auto"
            />
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t mt-4">
            <Button
              variant="outline"
              onClick={() => setIsSystemPromptModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                onFieldChange("systemPrompt", systemPromptValue);
                setIsSystemPromptModalOpen(false);
              }}
            >
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div
        className={`grid gap-4 ${
          selectedProvider === "retell" ? "grid-cols-1" : "grid-cols-2"
        }`}
      >
        <div className="space-y-2">
          <Label htmlFor="temperature">
            Temperature: {formData.temperature}
          </Label>
          <input
            type="range"
            id="temperature"
            min={FORM_VALIDATION.TEMPERATURE_MIN}
            max={
              selectedProvider === "retell"
                ? 1
                : FORM_VALIDATION.TEMPERATURE_MAX
            }
            step={FORM_VALIDATION.TEMPERATURE_STEP}
            value={formData.temperature}
            onChange={(e) =>
              onFieldChange("temperature", parseFloat(e.target.value))
            }
            className="w-full"
          />
          <p className="text-xs text-gray-500">
            Lower = more focused, Higher = more creative
          </p>
        </div>
        {selectedProvider !== "retell" && (
          <div className="space-y-2">
            <Label htmlFor="maxTokens">Max Tokens</Label>
            <Input
              id="maxTokens"
              type="number"
              min={FORM_VALIDATION.MAX_TOKENS_MIN}
              max={FORM_VALIDATION.MAX_TOKENS_MAX}
              value={formData.maxTokens}
              onChange={(e) =>
                onFieldChange("maxTokens", parseInt(e.target.value))
              }
            />
            <p className="text-xs text-gray-500">Maximum response length</p>
          </div>
        )}
      </div>
    </div>
  );
});
