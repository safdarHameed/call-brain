import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { CreateAgentRequest } from "@/types/agents";
import { useState } from "react";

interface AdvancedSettingsFormProps {
  formData: CreateAgentRequest;
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
}

export function AdvancedSettingsForm({ formData, onFieldChange }: AdvancedSettingsFormProps) {
  const [urlError, setUrlError] = useState("");

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    onFieldChange("webhookUrl", value);
    
    // Basic URL validation
    if (value && value.length > 0) {
      try {
        new URL(value);
        setUrlError("");
      } catch {
        setUrlError("Please enter a valid URL");
      }
    } else {
      setUrlError("");
    }
  };

  return (
    <div className="space-y-2">
      <Label htmlFor="webhookUrl">Webhook URL</Label>
      <Input
        id="webhookUrl"
        type="url"
        value={formData.webhookUrl}
        onChange={handleUrlChange}
        placeholder="https://your-domain.com/webhook"
        className={urlError ? "border-red-500" : ""}
      />
      {urlError && (
        <p className="text-xs text-red-500">{urlError}</p>
      )}
      <p className="text-xs text-gray-500">
        Optional webhook URL for receiving call events
      </p>
    </div>
  );
}