"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { X, Search, Loader2, Plus } from "lucide-react";
import { JSONSchemaProperty, GhlFieldMapping, GhlCustomField } from "@/types/structuredOutputs";
import { useCreateGhlCustomField } from "@/hooks/api/useGhl";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { cn } from "@/lib/utils";

interface PropertyFormProps {
  propertyKey: string;
  property: JSONSchemaProperty;
  customFields: GhlCustomField[];
  ghlMapping?: GhlFieldMapping;
  onKeyChange: (key: string) => void;
  onPropertyChange: (property: JSONSchemaProperty) => void;
  onGhlMappingChange: (field: GhlCustomField | null) => void;
  onRemove: () => void;
  canRemove: boolean;
}

export function PropertyForm({
  propertyKey,
  property,
  customFields,
  ghlMapping,
  onKeyChange,
  onPropertyChange,
  onGhlMappingChange,
  onRemove,
  canRemove,
}: PropertyFormProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [popoverOpen, setPopoverOpen] = useState(false);
  const createCustomFieldMutation = useCreateGhlCustomField();
  const { success: showSuccess, error: showError } = useToastContext();

  // Filter compatible custom fields based on property type
  const getCompatibleFieldTypes = (propType: string): string[] => {
    switch (propType) {
      case "string":
        return ["TEXT", "LARGE_TEXT", "EMAIL", "PHONE"];
      case "number":
        return ["NUMERICAL", "MONETORY"];
      case "boolean":
        return ["CHECKBOX"];
      case "array":
        // Arrays could map to multi-select options or tags
        return ["SINGLE_OPTIONS", "RADIO", "CHECKBOX"];
      default:
        return [];
    }
  };

  const compatibleTypes = getCompatibleFieldTypes(property.type);
  const filteredFields = customFields.filter((field) => {
    const matchesType = compatibleTypes.length === 0 || compatibleTypes.includes(field.dataType?.toUpperCase() || "");
    const matchesSearch =
      !searchTerm.trim() ||
      field.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      field.fieldKey?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesType && matchesSearch;
  });

  const canCreateField = searchTerm.trim() && !customFields.some(
    (field) => field.name?.toLowerCase() === searchTerm.toLowerCase()
  );

  const handleCreateCustomField = async () => {
    if (!searchTerm.trim()) return;

    const dataType = compatibleTypes[0] || "TEXT";
    try {
      const newField = await createCustomFieldMutation.mutateAsync({
        name: searchTerm.trim(),
        dataType,
        ...(property.type === "array" && property.items?.enum
          ? { choices: property.items.enum as string[] }
          : {}),
      });
      showSuccess(`Custom field "${newField.name}" created`);
      onGhlMappingChange(newField);
      setSearchTerm("");
      setPopoverOpen(false);
    } catch (error) {
      const message = handleApiError(error, "Failed to create custom field");
      showError(message);
    }
  };

  const handleTypeChange = (newType: string) => {
    const updatedProperty: JSONSchemaProperty = {
      ...property,
      type: newType as any,
    };

    // Reset type-specific fields
    if (newType !== "array") {
      delete updatedProperty.items;
    }
    if (newType !== "string" && newType !== "number") {
      delete updatedProperty.enum;
    }

    // Clear GHL mapping if type changes (may not be compatible)
    if (property.type !== newType) {
      onGhlMappingChange(null);
    }

    onPropertyChange(updatedProperty);
  };

  return (
    <Card className="border-gray-200">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-4">
            {/* Property Key */}
            <div className="space-y-2">
              <Label>Property Name (Key) *</Label>
              <Input
                value={propertyKey}
                onChange={(e) => onKeyChange(e.target.value)}
                placeholder="e.g., appointmentBooked"
                required
                className="font-mono"
              />
              <p className="text-xs text-gray-500">
                Use camelCase naming (e.g., customerName, orderDate)
              </p>
            </div>

            {/* Property Type */}
            <div className="space-y-2">
              <Label>Type *</Label>
              <Select
                value={property.type}
                onValueChange={handleTypeChange}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="string">String</SelectItem>
                  <SelectItem value="number">Number</SelectItem>
                  <SelectItem value="boolean">Boolean</SelectItem>
                  <SelectItem value="array">Array</SelectItem>
                  <SelectItem value="object">Object</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={property.description || ""}
                onChange={(e) =>
                  onPropertyChange({ ...property, description: e.target.value })
                }
                placeholder="Describe what this property should extract"
                rows={2}
              />
            </div>

            {/* Enum for string/number types */}
            {(property.type === "string" || property.type === "number") && (
              <div className="space-y-2">
                <Label>Enum Values (Optional)</Label>
                <p className="text-xs text-gray-500 mb-2">
                  Restrict values to specific options
                </p>
                <div className="space-y-2">
                  {(property.enum || []).map((value, index) => (
                    <div key={index} className="flex gap-2">
                      <Input
                        value={String(value)}
                        onChange={(e) => {
                          const newEnum = [...(property.enum || [])];
                          newEnum[index] =
                            property.type === "number"
                              ? Number(e.target.value)
                              : e.target.value;
                          onPropertyChange({ ...property, enum: newEnum });
                        }}
                        placeholder={
                          property.type === "number" ? "Enter number" : "Enter value"
                        }
                        type={property.type === "number" ? "number" : "text"}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const newEnum = [...(property.enum || [])];
                          newEnum.splice(index, 1);
                          onPropertyChange({
                            ...property,
                            enum: newEnum.length > 0 ? newEnum : undefined,
                          });
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onPropertyChange({
                        ...property,
                        enum: [...(property.enum || []), property.type === "number" ? 0 : ""],
                      });
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Enum Value
                  </Button>
                </div>
              </div>
            )}

            {/* GHL Custom Field Mapping */}
            <div className="space-y-2">
              <Label>GoHighLevel Custom Field</Label>
              <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      "w-full justify-between",
                      !ghlMapping?.ghlCustomField && "text-gray-500"
                    )}
                  >
                    <span className="truncate">
                      {ghlMapping?.ghlCustomField
                        ? ghlMapping.ghlCustomField.name
                        : "Select or create custom field"}
                    </span>
                    {createCustomFieldMutation.isPending && (
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0" align="start">
                  <div className="border-b p-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                      <Input
                        placeholder="Search custom fields"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9"
                        autoFocus
                      />
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {customFields.length === 0 ? (
                      <div className="px-3 py-4 text-sm text-gray-500">
                        No custom fields available. Create one below or configure GoHighLevel integration.
                      </div>
                    ) : filteredFields.length > 0 ? (
                      filteredFields.map((field) => (
                        <button
                          key={field.id}
                          type="button"
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100"
                          onClick={() => {
                            onGhlMappingChange(field);
                            setPopoverOpen(false);
                          }}
                        >
                          <div className="truncate">{field.name}</div>
                          {field.fieldKey && (
                            <div className="text-xs text-gray-500">Key: {field.fieldKey}</div>
                          )}
                          {field.dataType && (
                            <div className="text-xs text-gray-400">Type: {field.dataType}</div>
                          )}
                        </button>
                      ))
                    ) : searchTerm.trim() ? (
                      <div className="px-3 py-4 text-sm text-gray-500">
                        No custom fields found matching "{searchTerm}". Try a different search term or create a new field.
                      </div>
                    ) : (
                      <div className="px-3 py-4 text-sm text-gray-500">
                        No compatible custom fields found for type "{property.type}". You can still create a new field below.
                      </div>
                    )}
                  </div>
                  {canCreateField && (
                    <div className="border-t p-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={handleCreateCustomField}
                        disabled={createCustomFieldMutation.isPending}
                      >
                        {createCustomFieldMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Creating...
                          </>
                        ) : (
                          <>
                            <Plus className="mr-2 h-4 w-4" />
                            Create "{searchTerm.trim()}"
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                  {ghlMapping?.ghlCustomField && (
                    <div className="border-t p-2">
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full text-sm text-red-600"
                        onClick={() => {
                          onGhlMappingChange(null);
                          setPopoverOpen(false);
                        }}
                      >
                        <X className="mr-2 h-4 w-4" />
                        Remove Mapping
                      </Button>
                    </div>
                  )}
                </PopoverContent>
              </Popover>
              <p className="text-xs text-gray-500">
                Map this property to a GHL custom field to automatically sync call data
              </p>
            </div>
          </div>

          {/* Remove Button */}
          {canRemove && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              className="text-red-600 hover:text-red-700"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

