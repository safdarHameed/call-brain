"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { KnowledgeBaseFormData } from "@/types/knowledgebase";

interface BasicKnowledgeBaseFormProps {
  formData: KnowledgeBaseFormData;
  selectedProvider: "retell" | "vapi";
  onFieldChange: (field: keyof KnowledgeBaseFormData, value: any) => void;
  validation: {
    errors: Record<string, string>;
    isValid: boolean;
  };
}

export function BasicKnowledgeBaseForm({
  formData,
  selectedProvider,
  onFieldChange,
  validation,
}: BasicKnowledgeBaseFormProps) {
  return (
    <div className="space-y-4">
      {/* Provider-specific fields */}
      {selectedProvider === "retell" && (
        <>
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">
              Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="name"
              placeholder="Enter knowledge base name"
              value={formData.name}
              onChange={(e) => onFieldChange("name", e.target.value)}
              className={validation.errors.name ? "border-red-500" : ""}
            />
            {validation.errors.name && (
              <p className="text-sm text-red-600">{validation.errors.name}</p>
            )}
          </div>
        </>
      )}

      {selectedProvider === "vapi" && (
        <>
          {/* Function Name */}
          <div className="space-y-2">
            <Label htmlFor="functionName">
              Function Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="functionName"
              placeholder="search_knowledge_base"
              value={formData.functionName}
              onChange={(e) => onFieldChange("functionName", e.target.value)}
              className={validation.errors.functionName ? "border-red-500" : ""}
            />
            {validation.errors.functionName && (
              <p className="text-sm text-red-600">
                {validation.errors.functionName}
              </p>
            )}
            <p className="text-sm text-gray-600">
              Function name that the AI will call to search this knowledge base
            </p>
          </div>

          {/* Function Description */}
          <div className="space-y-2">
            <Label htmlFor="functionDescription">
              Function Description <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="functionDescription"
              placeholder="Search through the knowledge base for relevant information"
              value={formData.functionDescription}
              onChange={(e) =>
                onFieldChange("functionDescription", e.target.value)
              }
              rows={2}
              className={
                validation.errors.functionDescription ? "border-red-500" : ""
              }
            />
            {validation.errors.functionDescription && (
              <p className="text-sm text-red-600">
                {validation.errors.functionDescription}
              </p>
            )}
            <p className="text-sm text-gray-600">
              Description of what this function does (helps the AI understand
              when to use it)
            </p>
          </div>
        </>
      )}

      {/* Content requirement notice */}
      {validation.errors.content && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-sm text-red-600">{validation.errors.content}</p>
        </div>
      )}
    </div>
  );
}
