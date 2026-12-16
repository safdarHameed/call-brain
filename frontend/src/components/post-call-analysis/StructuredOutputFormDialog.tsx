"use client";

import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, X, Loader2, Users, Check, ChevronDown, Search } from "lucide-react";
import {
  useCreateStructuredOutput,
  useUpdateStructuredOutput,
} from "@/hooks/api/useStructuredOutputs";
import {
  StructuredOutput,
  JSONSchema,
  JSONSchemaProperty,
  GhlFieldMapping,
} from "@/types/structuredOutputs";
import { useGhlCustomFields, GhlCustomField } from "@/hooks/api/useGhl";
import { useAgents } from "@/hooks/api/useAgents";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { PropertyForm } from "./PropertyForm";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StructuredOutputFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingOutput?: StructuredOutput | null;
}

export function StructuredOutputFormDialog({
  open,
  onOpenChange,
  editingOutput,
}: StructuredOutputFormDialogProps) {
  const [name, setName] = useState("");
  const [properties, setProperties] = useState<
    Array<{ key: string; property: JSONSchemaProperty }>
  >([]);
  const [ghlFieldMappings, setGhlFieldMappings] = useState<GhlFieldMapping[]>([]);
  const [selectedAssistantIds, setSelectedAssistantIds] = useState<string[]>([]);
  const [assistantDropdownOpen, setAssistantDropdownOpen] = useState(false);
  const [assistantSearchValue, setAssistantSearchValue] = useState("");
  const assistantDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        assistantDropdownRef.current &&
        !assistantDropdownRef.current.contains(event.target as Node)
      ) {
        setAssistantDropdownOpen(false);
      }
    };

    if (assistantDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [assistantDropdownOpen]);

  const createMutation = useCreateStructuredOutput();
  const updateMutation = useUpdateStructuredOutput();
  const { success: showSuccess, error: showError } = useToastContext();
  const customFieldsQuery = useGhlCustomFields();
  const customFields = (customFieldsQuery.data ?? []) as GhlCustomField[];
  const { data: agentsData } = useAgents();
  const agents = (agentsData?.data?.agents || []).filter(agent => agent.provider === "vapi");

  // Filter agents based on search
  const filteredAgents = agents.filter((agent) =>
    agent.name.toLowerCase().includes(assistantSearchValue.toLowerCase())
  );

  const getSelectedAgents = () => {
    return agents.filter((agent) => selectedAssistantIds.includes(agent.id));
  };

  // Initialize form when editing
  useEffect(() => {
    if (editingOutput && open) {
      setName(editingOutput.name);
      const props = Object.entries(editingOutput.schema?.properties || {}).map(
        ([key, property]) => ({
          key,
          property: property as JSONSchemaProperty,
        })
      );
      setProperties(props);
      setGhlFieldMappings(editingOutput.ghlFieldMappings || []);
      setSelectedAssistantIds(editingOutput.assistantIds || []);
    } else if (!editingOutput && open) {
      // Reset form for new output
      setName("");
      setProperties([]);
      setGhlFieldMappings([]);
      setSelectedAssistantIds([]);
    }
  }, [editingOutput, open]);

  const addProperty = () => {
    setProperties([
      ...properties,
      {
        key: "",
        property: {
          type: "string",
          description: "",
        },
      },
    ]);
  };

  const removeProperty = (index: number) => {
    const newProperties = properties.filter((_, i) => i !== index);
    setProperties(newProperties);
    // Remove corresponding GHL mapping
    const removedKey = properties[index]?.key;
    if (removedKey) {
      setGhlFieldMappings(
        ghlFieldMappings.filter((m) => m.propertyName !== removedKey)
      );
    }
  };

  const updateProperty = (
    index: number,
    field: "key" | "property",
    value: any
  ) => {
    const newProperties = [...properties];
    if (field === "key") {
      const oldKey = newProperties[index].key;
      newProperties[index].key = value;
      // Update GHL mapping property name if it exists
      if (oldKey) {
        setGhlFieldMappings(
          ghlFieldMappings.map((m) =>
            m.propertyName === oldKey ? { ...m, propertyName: value } : m
          )
        );
      }
    } else {
      newProperties[index].property = { ...newProperties[index].property, ...value };
    }
    setProperties(newProperties);
  };

  const updateGhlMapping = (propertyName: string, field: GhlCustomField | null) => {
    const existingIndex = ghlFieldMappings.findIndex(
      (m) => m.propertyName === propertyName
    );

    if (existingIndex >= 0) {
      if (field) {
        ghlFieldMappings[existingIndex] = {
          propertyName,
          ghlCustomField: {
            id: field.id,
            name: field.name,
            fieldKey: field.fieldKey,
            dataType: field.dataType,
          },
          missingOnGHL: false,
        };
      } else {
        ghlFieldMappings.splice(existingIndex, 1);
      }
    } else if (field) {
      ghlFieldMappings.push({
        propertyName,
        ghlCustomField: {
          id: field.id,
          name: field.name,
          fieldKey: field.fieldKey,
          dataType: field.dataType,
        },
        missingOnGHL: false,
      });
    }

    setGhlFieldMappings([...ghlFieldMappings]);
  };

  const buildSchema = (): JSONSchema => {
    const schemaProperties: Record<string, JSONSchemaProperty> = {};
    const required: string[] = [];

    properties.forEach(({ key, property }) => {
      if (key) {
        schemaProperties[key] = property;
        // Add to required if needed (you can add a checkbox for this later)
      }
    });

    return {
      type: "object",
      properties: schemaProperties,
      required: required.length > 0 ? required : undefined,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      showError("Name is required");
      return;
    }

    if (properties.length === 0) {
      showError("At least one property is required");
      return;
    }

    // Validate all properties have keys
    const invalidProperties = properties.filter((p) => !p.key.trim());
    if (invalidProperties.length > 0) {
      showError("All properties must have a key name");
      return;
    }

    const schema = buildSchema();

    try {
      if (editingOutput) {
        await updateMutation.mutateAsync({
          id: editingOutput.id,
          data: {
            name,
            schema,
            ghlFieldMappings,
            assistantIds: selectedAssistantIds,
          },
        });
        showSuccess("Structured output updated successfully");
      } else {
        await createMutation.mutateAsync({
          name,
          schema,
          ghlFieldMappings,
          assistantIds: selectedAssistantIds.length > 0 ? selectedAssistantIds : undefined,
        });
        showSuccess("Structured output created successfully");
      }
      onOpenChange(false);
    } catch (error) {
      const message = handleApiError(
        error,
        editingOutput
          ? "Failed to update structured output"
          : "Failed to create structured output"
      );
      showError(message);
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingOutput ? "Edit Structured Output" : "Create Structured Output"}
          </DialogTitle>
          <DialogDescription>
            Define a JSON Schema to extract structured data from calls. Map properties
            to GoHighLevel custom fields to automatically sync data.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., appointment_summary"
              required
            />
          </div>

          {/* Link Assistants */}
          <div className="space-y-4">
            <div>
              <Label>Link to Assistants (Optional)</Label>
              <p className="text-xs text-gray-500 mb-2">
                Select which VAPI assistants should use this structured output. If none are selected, it can be attached manually later.
              </p>
              
              {agents.length === 0 ? (
                <div className="p-4 border border-gray-200 rounded-lg bg-gray-50">
                  <p className="text-sm text-gray-500">
                    No VAPI agents available. Create an agent first to link it to this structured output.
                  </p>
                </div>
              ) : (
                <div className="relative" ref={assistantDropdownRef}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAssistantDropdownOpen(!assistantDropdownOpen)}
                    className="w-full justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      <span>
                        {getSelectedAgents().length === 0
                          ? "Select assistants..."
                          : `${getSelectedAgents().length} assistant${getSelectedAgents().length !== 1 ? "s" : ""} selected`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {agents.length} available
                      </Badge>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 transition-transform",
                          assistantDropdownOpen && "rotate-180"
                        )}
                      />
                    </div>
                  </Button>

                  {assistantDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 z-50 mt-2 bg-white border border-gray-200 rounded-md shadow-lg max-h-96 overflow-auto">
                      {/* Search Input */}
                      <div className="p-3 border-b">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                          <Input
                            placeholder="Search assistants..."
                            value={assistantSearchValue}
                            onChange={(e) => setAssistantSearchValue(e.target.value)}
                            className="pl-10"
                          />
                        </div>
                      </div>

                      {/* Agent List */}
                      {filteredAgents.length === 0 ? (
                        <div className="p-4 text-center text-sm text-gray-500">
                          No assistants found
                        </div>
                      ) : (
                        <div className="p-2">
                          {filteredAgents.map((agent) => {
                            const isSelected = selectedAssistantIds.includes(agent.id);
                            return (
                              <div
                                key={agent.id}
                                className="flex items-center space-x-2 p-2 rounded hover:bg-gray-50 cursor-pointer"
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedAssistantIds(
                                      selectedAssistantIds.filter(id => id !== agent.id)
                                    );
                                  } else {
                                    setSelectedAssistantIds([
                                      ...selectedAssistantIds,
                                      agent.id,
                                    ]);
                                  }
                                }}
                              >
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setSelectedAssistantIds([
                                        ...selectedAssistantIds,
                                        agent.id,
                                      ]);
                                    } else {
                                      setSelectedAssistantIds(
                                        selectedAssistantIds.filter(id => id !== agent.id)
                                      );
                                    }
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                />
                                <label className="flex-1 cursor-pointer text-sm">
                                  {agent.name}
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
              
              {selectedAssistantIds.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {getSelectedAgents().map((agent) => (
                    <Badge key={agent.id} variant="secondary" className="flex items-center gap-1">
                      {agent.name}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAssistantIds(
                            selectedAssistantIds.filter(id => id !== agent.id)
                          );
                        }}
                        className="ml-1 hover:text-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Properties */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Schema Properties *</Label>
              <Button type="button" variant="outline" size="sm" onClick={addProperty}>
                <Plus className="h-4 w-4 mr-2" />
                Add Property
              </Button>
            </div>

            {properties.length === 0 ? (
              <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                <p className="text-gray-500 mb-4">No properties added yet</p>
                <Button type="button" variant="outline" onClick={addProperty}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Property
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {properties.map((prop, index) => (
                  <PropertyForm
                    key={index}
                    propertyKey={prop.key}
                    property={prop.property}
                    customFields={customFields}
                    ghlMapping={ghlFieldMappings.find(
                      (m) => m.propertyName === prop.key
                    )}
                    onKeyChange={(key) => updateProperty(index, "key", key)}
                    onPropertyChange={(property) =>
                      updateProperty(index, "property", property)
                    }
                    onGhlMappingChange={(field) =>
                      updateGhlMapping(prop.key || `prop_${index}`, field)
                    }
                    onRemove={() => removeProperty(index)}
                    canRemove={properties.length > 1}
                  />
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {editingOutput ? "Updating..." : "Creating..."}
                </>
              ) : (
                editingOutput ? "Update" : "Create"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

