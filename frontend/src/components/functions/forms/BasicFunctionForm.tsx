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
import { FUNCTION_VALIDATION } from "@/types/functions";
import { useState } from "react";

interface BasicFunctionFormProps {
  formData: any;
  selectedProvider: "retell" | "vapi";
  onFieldChange: (field: string, value: any) => void;
}

export function BasicFunctionForm({
  formData,
  selectedProvider,
  onFieldChange,
}: BasicFunctionFormProps) {
  const [nameError, setNameError] = useState("");
  const [urlError, setUrlError] = useState("");

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;

    if (selectedProvider === "retell") {
      onFieldChange("name", value);
    } else {
      onFieldChange("function.name", value);
    }

    // Basic validation
    if (value.length === 0) {
      setNameError("Function name is required");
    } else if (value.length > FUNCTION_VALIDATION.NAME_MAX_LENGTH) {
      setNameError(
        `Name must be ${FUNCTION_VALIDATION.NAME_MAX_LENGTH} characters or less`
      );
    } else if (
      selectedProvider === "retell" &&
      !/^[a-zA-Z0-9_-]{1,64}$/.test(value)
    ) {
      setNameError(
        "Name must contain only a-z, A-Z, 0-9, underscores, and dashes (max 64 characters)"
      );
    } else {
      setNameError("");
    }
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;

    if (selectedProvider === "retell") {
      onFieldChange("url", value);
    } else {
      onFieldChange("server.url", value);
    }

    // Basic URL validation
    if (value && value.length > 0) {
      try {
        new URL(value);
        setUrlError("");
      } catch {
        setUrlError("Please enter a valid URL");
      }
    } else if (FUNCTION_VALIDATION.URL_REQUIRED) {
      setUrlError("URL is required");
    } else {
      setUrlError("");
    }
  };

  const handleDescriptionChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const value = e.target.value;

    if (selectedProvider === "retell") {
      onFieldChange("description", value);
    } else {
      onFieldChange("function.description", value);
    }
  };

  const getName = () => {
    return selectedProvider === "retell"
      ? formData.name
      : formData.function?.name || "";
  };

  const getUrl = () => {
    return selectedProvider === "retell"
      ? formData.url
      : formData.server?.url || "";
  };

  const getDescription = () => {
    return selectedProvider === "retell"
      ? formData.description
      : formData.function?.description || "";
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Function Name *</Label>
          <Input
            id="name"
            value={getName()}
            onChange={handleNameChange}
            placeholder="get_customer_info"
            maxLength={FUNCTION_VALIDATION.NAME_MAX_LENGTH}
            required
            className={nameError ? "border-red-500" : ""}
          />
          {nameError && <p className="text-xs text-red-500">{nameError}</p>}
          <p className="text-xs text-gray-500">
            Use snake_case for function names (e.g., get_customer_info)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-2">
          <Label htmlFor="url">Webhook URL *</Label>
          <Input
            id="url"
            type="url"
            value={getUrl()}
            onChange={handleUrlChange}
            placeholder="https://api.example.com/webhook"
            required
            className={urlError ? "border-red-500" : ""}
          />
          {urlError && <p className="text-xs text-red-500">{urlError}</p>}
          <p className="text-xs text-gray-500">
            The endpoint URL that will receive function calls from your AI agent
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-2">
          <Label htmlFor="description">Description *</Label>
          <Textarea
            id="description"
            value={getDescription()}
            onChange={handleDescriptionChange}
            placeholder="Retrieves customer information from the database using customer ID"
            rows={3}
            maxLength={FUNCTION_VALIDATION.DESCRIPTION_MAX_LENGTH}
            required
          />
          <p className="text-xs text-gray-500">
            Clear description of what this function does. This helps the AI
            understand when to use it.
          </p>
        </div>
      </div>

      {selectedProvider === "retell" && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="timeout">Timeout (ms)</Label>
            <Input
              id="timeout"
              type="number"
              min={FUNCTION_VALIDATION.TIMEOUT_MIN_MS}
              max={FUNCTION_VALIDATION.TIMEOUT_MAX_MS}
              value={formData.timeout_ms || 10000}
              onChange={(e) =>
                onFieldChange("timeout_ms", parseInt(e.target.value))
              }
            />
            <p className="text-xs text-gray-500">
              Timeout in milliseconds (1000-600000)
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="execution_message">Execution Message</Label>
            <Input
              id="execution_message"
              value={formData.execution_message_description || ""}
              onChange={(e) =>
                onFieldChange("execution_message_description", e.target.value)
              }
              placeholder="Looking up customer information..."
            />
            <p className="text-xs text-gray-500">
              Message shown while function executes
            </p>
          </div>
        </div>
      )}

      {selectedProvider === "vapi" && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="timeout">Timeout (seconds)</Label>
            <Input
              id="timeout"
              type="number"
              min={FUNCTION_VALIDATION.TIMEOUT_MIN_SECONDS}
              max={FUNCTION_VALIDATION.TIMEOUT_MAX_SECONDS}
              value={formData.server?.timeoutSeconds || 10}
              onChange={(e) =>  {
                   return (parseInt(e.target.value) > 300) ? onFieldChange("server.timeoutSeconds", 300) : 
                   onFieldChange("server.timeoutSeconds", parseInt(e.target.value))
                }
              }
            />
            <p className="text-xs text-gray-500">Timeout in seconds (1-600)</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="async">Execution Type</Label>
            <Select
              value={formData.async ? "async" : "sync"}
              onValueChange={(value) =>
                onFieldChange("async", value === "async")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sync">Synchronous</SelectItem>
                <SelectItem value="async">Asynchronous</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500">
              Whether the function runs synchronously or asynchronously
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
