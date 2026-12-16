import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useGhlCustomFields, useCreateGhlCustomField, GhlCustomField } from "@/hooks/api/useGhl";
import { CreateAgentRequest, PostCallAnalysisVariable } from "@/types/agents";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { cn } from "@/lib/utils";
import { X, Plus, Loader2, Search, AlertCircle, ChevronDown, ChevronUp } from "lucide-react";
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  isDefaultRetellField,
  ensureDefaultRetellFields,
} from "@/constants/retellDefaults";

interface PostCallAnalysisFormProps {
  formData: CreateAgentRequest;
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
  onValidationChange?: (isValid: boolean) => void;
  selectedProvider?: "retell" | "vapi";
}

export function PostCallAnalysisForm({
  formData,
  onFieldChange,
  onValidationChange,
  selectedProvider,
}: PostCallAnalysisFormProps) {
  const [expandedVariables, setExpandedVariables] = useState<Set<number>>(new Set());
  
  // Ensure default Retell fields are always present
  const variables: PostCallAnalysisVariable[] = useMemo(() => {
    const baseVariables = formData.postCallAnalysis || [];
    if (selectedProvider === "retell") {
      return ensureDefaultRetellFields(baseVariables);
    }
    return baseVariables;
  }, [formData.postCallAnalysis, selectedProvider]);

  // Sync back to formData if defaults were added and initialize expanded state
  useEffect(() => {
    if (selectedProvider === "retell") {
      const ensured = ensureDefaultRetellFields(formData.postCallAnalysis || []);
      if (ensured.length !== (formData.postCallAnalysis || []).length) {
        onFieldChange("postCallAnalysis", ensured);
      }
    }
  }, [selectedProvider, formData.postCallAnalysis, onFieldChange]);

  // Variables are collapsed by default - no initialization needed

  const { success: showSuccess, error: showError } = useToastContext();
  const customFieldsQuery = useGhlCustomFields();
  const customFields = (customFieldsQuery.data ?? []) as GhlCustomField[];
  const customFieldsLoading = customFieldsQuery.isLoading;
  const customFieldsFetching = customFieldsQuery.isFetching;
  const customFieldsError = customFieldsQuery.error;

  const createCustomFieldMutation = useCreateGhlCustomField();
  const [openFieldIndex, setOpenFieldIndex] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const isCreatingField = createCustomFieldMutation.isPending;

  const getFieldTypesForVariable = useCallback(
    (variableType: PostCallAnalysisVariable["type"]): string[] => {
      // Based on GHL API: https://marketplace.gohighlevel.com/docs/ghl/custom-fields/create-custom-field
      switch (variableType) {
        case "string":
          // String can map to TEXT, LARGE_TEXT, EMAIL, or PHONE
          return ["TEXT", "LARGE_TEXT", "EMAIL", "PHONE"];
        case "number":
          // Number can map to NUMERICAL or MONETORY (for currency values)
          return ["NUMERICAL", "MONETORY"];
        case "boolean":
          // Boolean maps to CHECKBOX (GHL CHECKBOX expects array of option values)
          return ["CHECKBOX"];
        case "enum":
          // Enum can map to SINGLE_OPTIONS or RADIO
          return ["SINGLE_OPTIONS", "RADIO"];
        default:
          return [];
      }
    },
    []
  );

  // Legacy function for backward compatibility (returns first type)
  const getFieldTypeForVariable = useCallback(
    (variableType: PostCallAnalysisVariable["type"]) => {
      const types = getFieldTypesForVariable(variableType);
      return types.length > 0 ? types[0] : null;
    },
    [getFieldTypesForVariable]
  );

  const filteredFields = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const currentVariableType =
      openFieldIndex != null ? variables[openFieldIndex]?.type : undefined;
    const compatibleFieldTypes = currentVariableType
      ? getFieldTypesForVariable(currentVariableType)
      : [];

    if (!currentVariableType || compatibleFieldTypes.length === 0) {
      return [];
    }

    // Filter fields that match any of the compatible types
    const typeFiltered = customFields.filter((field) => {
      const fieldDataType = field.dataType?.toUpperCase();
      return compatibleFieldTypes.includes(fieldDataType);
    });

    // Apply search term filter if provided
    if (!term) {
      return typeFiltered;
    }

    return typeFiltered.filter((field) => {
      const name = field?.name?.toLowerCase() ?? "";
      const key = field?.fieldKey?.toLowerCase() ?? "";
      return name.includes(term) || key.includes(term);
    });
  }, [customFields, getFieldTypesForVariable, openFieldIndex, searchTerm, variables]);

  const canCreateField = useMemo(() => {
    const trimmed = searchTerm.trim();
    const currentVariableType =
      openFieldIndex != null ? variables[openFieldIndex]?.type : undefined;
    if (!currentVariableType) {
      return false;
    }

    if (!trimmed) {
      return false;
    }
    const lower = trimmed.toLowerCase();
    return !customFields.some(
      (field) => (field?.name?.toLowerCase() ?? "") === lower
    );
  }, [customFields, openFieldIndex, searchTerm, variables]);

  useEffect(() => {
    if (customFieldsError) {
      const message = handleApiError(
        customFieldsError,
        "Failed to load custom fields"
      );
      showError(message);
    }
  }, [customFieldsError, showError]);

  // Validation state for each variable
  const [validationErrors, setValidationErrors] = useState<{
    [index: number]: {
      name?: string;
      choices?: string;
    };
  }>({});

  // Validate snake_case pattern
  const isValidSnakeCase = (name: string): boolean => {
    // Snake case: lowercase letters, numbers, and underscores
    // Can start with letter or underscore, can have underscores between words
    // Pattern: ^[a-z_][a-z0-9_]*$
    const snakeCaseRegex = /^[a-z_][a-z0-9_]*$/;
    return snakeCaseRegex.test(name);
  };

  // Validate a single variable
  const validateVariable = (variable: PostCallAnalysisVariable, index: number) => {
    const errors: { name?: string; choices?: string } = {};
    
    // Name is required
    if (!variable.name || !variable.name.trim()) {
      errors.name = "Variable name is required";
    } else {
      // Validate snake_case format
      const trimmedName = variable.name.trim();
      if (!isValidSnakeCase(trimmedName)) {
        errors.name = "Variable name must be in snake_case (e.g., customer_name, order_id)";
      }
    }
    
    // For enum type, choices must exist and have at least one non-empty value
    if (variable.type === "enum") {
      if (!variable.choices || variable.choices.length === 0) {
        errors.choices = "At least one choice is required for enum type";
      } else {
        // Check if all choices are empty
        const hasValidChoice = variable.choices.some(choice => choice && choice.trim());
        if (!hasValidChoice) {
          errors.choices = "At least one choice must have a value";
        }
      }
    }
    
    return errors;
  };

  // Validate all variables
  const validateAll = () => {
    const errors: { [index: number]: { name?: string; choices?: string } } = {};
    variables.forEach((variable, index) => {
      const variableErrors = validateVariable(variable, index);
      if (Object.keys(variableErrors).length > 0) {
        errors[index] = variableErrors;
      }
    });
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Validate on blur or when relevant fields change
  useEffect(() => {
    if (variables.length > 0) {
      const errors: { [index: number]: { name?: string; choices?: string } } = {};
      variables.forEach((variable, index) => {
        const variableErrors = validateVariable(variable, index);
        if (Object.keys(variableErrors).length > 0) {
          errors[index] = variableErrors;
        }
      });
      setValidationErrors(errors);
      const isValid = Object.keys(errors).length === 0;
      onValidationChange?.(isValid);
    } else {
      setValidationErrors({});
      onValidationChange?.(true); // Empty is valid
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variables, onValidationChange]);

  // Make validateAll available globally for parent component to call during form submission
  useEffect(() => {
    (window as any).__validatePostCallAnalysis = () => validateAll();
    return () => {
      delete (window as any).__validatePostCallAnalysis;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variables]);

  const addVariable = () => {
    const newVariable: PostCallAnalysisVariable = {
      type: "string",
      name: "",
      description: "",
    };
    onFieldChange("postCallAnalysis", [...variables, newVariable]);
  };

  const removeVariable = (index: number) => {
    const variable = variables[index];
    
    // Prevent deletion of default Retell fields
    if (selectedProvider === "retell" && isDefaultRetellField(variable)) {
      return; // Don't allow deletion
    }
    
    const newVariables = variables.filter((_, i) => i !== index);
    onFieldChange("postCallAnalysis", newVariables);
  };

  const updateVariable = (
    index: number,
    field: keyof PostCallAnalysisVariable,
    value: any
  ) => {
    const variable = variables[index];
    
    // Prevent name and type changes for default Retell fields
    if (
      selectedProvider === "retell" &&
      isDefaultRetellField(variable) &&
      (field === "name" || field === "type")
    ) {
      return; // Don't allow changes to name or type for default fields
    }

    const newVariables = [...variables];
    const updatedVariable = { ...newVariables[index], [field]: value };

    // Reset type-specific fields when type changes
    if (field === "type") {
      if (value === "enum") {
        // Initialize with one empty choice so user can start typing
        updatedVariable.choices = [""];
        delete updatedVariable.examples;
      } else if (value === "string") {
        updatedVariable.examples = [];
        delete updatedVariable.choices;
      } else {
        delete updatedVariable.choices;
        delete updatedVariable.examples;
      }
    }

    newVariables[index] = updatedVariable as PostCallAnalysisVariable;
    onFieldChange("postCallAnalysis", newVariables);
  };

  const applyCustomField = useCallback(
    (index: number, field: GhlCustomField | null) => {
      const newVariables = [...variables];
      if (!newVariables[index]) return;

      newVariables[index] = {
        ...newVariables[index],
        ghlCustomField: field,
        missingOnGHL: false,
        missingonGHL: false,
      };

      onFieldChange("postCallAnalysis", newVariables);
    },
    [onFieldChange, variables]
  );

  const handleSelectCustomField = useCallback(
    (index: number, field: GhlCustomField) => {
      applyCustomField(index, field);
      setOpenFieldIndex(null);
    },
    [applyCustomField]
  );

  const handleClearCustomField = useCallback(
    (index: number) => {
      applyCustomField(index, null);
    },
    [applyCustomField]
  );

  const handleCreateCustomField = useCallback(
    async (index: number) => {
      const name = searchTerm.trim();
      const variableType = variables[index]?.type;
      const dataType = getFieldTypeForVariable(variableType);
      if (!name || !dataType) return;
      try {
        const newField = await createCustomFieldMutation.mutateAsync({
          name,
          dataType,
          ...(variableType === "enum"
            ? {
                choices: (variables[index]?.choices || []).filter(
                  (choice): choice is string => !!choice?.trim()
                ),
              }
            : {}),
        });
        showSuccess(`Custom field "${newField.name}" created`);
        applyCustomField(index, newField);
        setSearchTerm("");
        setOpenFieldIndex(null);
      } catch (error) {
        const message = handleApiError(
          error,
          "Failed to create custom field"
        );
        showError(message);
      }
    },
    [
      applyCustomField,
      createCustomFieldMutation,
      searchTerm,
      showError,
      showSuccess,
      variables,
    ]
  );

  const addChoice = (index: number) => {
    const newVariables = [...variables];
    const variable = newVariables[index];
    if (variable.type === "enum" && variable.choices) {
      variable.choices = [...variable.choices, ""];
      newVariables[index] = variable;
      onFieldChange("postCallAnalysis", newVariables);
    }
  };

  const updateChoice = (varIndex: number, choiceIndex: number, value: string) => {
    const newVariables = [...variables];
    const variable = newVariables[varIndex];
    if (variable.type === "enum" && variable.choices) {
      variable.choices[choiceIndex] = value;
      newVariables[varIndex] = variable;
      onFieldChange("postCallAnalysis", newVariables);
    }
  };

  const removeChoice = (varIndex: number, choiceIndex: number) => {
    const newVariables = [...variables];
    const variable = newVariables[varIndex];
    if (variable.type === "enum" && variable.choices) {
      // Prevent removing the last choice
      if (variable.choices.length <= 1) {
        return;
      }
      variable.choices = variable.choices.filter((_, i) => i !== choiceIndex);
      newVariables[varIndex] = variable;
      onFieldChange("postCallAnalysis", newVariables);
    }
  };

  const addExample = (index: number) => {
    const newVariables = [...variables];
    const variable = newVariables[index];
    if (variable.type === "string" && variable.examples) {
      variable.examples = [...variable.examples, ""];
      newVariables[index] = variable;
      onFieldChange("postCallAnalysis", newVariables);
    } else if (variable.type === "string") {
      variable.examples = [""];
      newVariables[index] = variable;
      onFieldChange("postCallAnalysis", newVariables);
    }
  };

  const updateExample = (
    varIndex: number,
    exampleIndex: number,
    value: string
  ) => {
    const newVariables = [...variables];
    const variable = newVariables[varIndex];
    if (variable.type === "string" && variable.examples) {
      variable.examples[exampleIndex] = value;
      newVariables[varIndex] = variable;
      onFieldChange("postCallAnalysis", newVariables);
    }
  };

  const removeExample = (varIndex: number, exampleIndex: number) => {
    const newVariables = [...variables];
    const variable = newVariables[varIndex];
    if (variable.type === "string" && variable.examples) {
      variable.examples = variable.examples.filter((_, i) => i !== exampleIndex);
      newVariables[varIndex] = variable;
      onFieldChange("postCallAnalysis", newVariables);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Post Call Analysis Variables
        </h3>
        <p className="text-sm text-gray-600">
          Define variables to extract from call transcripts for analysis
        </p>
      </div>

      {variables.length === 0 ? (
        <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
          <p className="text-gray-500 mb-4">No variables added yet</p>
          <Button type="button" variant="outline" onClick={addVariable}>
            <Plus className="h-4 w-4 mr-2" />
            Add Variable
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {variables.map((variable, index) => {
            const isMissingOnGhl =
              variable.missingOnGHL === true || variable.missingonGHL === true;
            const isExpanded = expandedVariables.has(index);
            const displayName = variable.name || variable.description || `Variable ${index + 1}`;
            const isDefault = selectedProvider === "retell" && isDefaultRetellField(variable);

            return (
              <div
                key={index}
                className={cn(
                  "rounded-lg border",
                  isMissingOnGhl ? "border-red-300" : "border-gray-200"
                )}
              >
                {/* Collapsible Header */}
                <div
                  className={cn(
                    "flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors",
                    isExpanded && "border-b border-gray-200"
                  )}
                  onClick={() => {
                    const newExpanded = new Set(expandedVariables);
                    if (isExpanded) {
                      newExpanded.delete(index);
                    } else {
                      newExpanded.add(index);
                    }
                    setExpandedVariables(newExpanded);
                  }}
                >
                  <div className="flex items-center gap-2 flex-1">
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-gray-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-gray-500" />
                    )}
                    <h4 className="font-medium text-gray-900">
                      {displayName}
                    </h4>
                    {isDefault && (
                      <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                        Default
                      </span>
                    )}
                    {variable.ghlCustomField && (
                      <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded">
                        Mapped
                      </span>
                    )}
                  </div>
                  {!isDefault && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeVariable(index);
                      }}
                      className="text-red-600 hover:text-red-700"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {/* Collapsible Content */}
                {isExpanded && (
                  <div className="p-4 space-y-4">

                {/* Variable Type */}
                <div className="space-y-2">
                  <Label htmlFor={`type-${index}`}>Variable Type *</Label>
                  <Select
                    value={variable.type}
                    onValueChange={(value: "string" | "enum" | "boolean" | "number") =>
                      updateVariable(index, "type", value)
                    }
                    disabled={
                      selectedProvider === "retell" &&
                      isDefaultRetellField(variable)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select variable type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="string">Text (String)</SelectItem>
                      <SelectItem value="enum">Selector (Enum)</SelectItem>
                      <SelectItem value="boolean">Boolean</SelectItem>
                      <SelectItem value="number">Number</SelectItem>
                    </SelectContent>
                  </Select>
                  {selectedProvider === "retell" &&
                    isDefaultRetellField(variable) && (
                      <p className="text-xs text-gray-500">
                        Default Retell field - type cannot be changed
                      </p>
                    )}
                </div>

                {/* Variable Name */}
                <div className="space-y-2">
                  <Label htmlFor={`name-${index}`}>Variable Name *</Label>
                  <Input
                    id={`name-${index}`}
                    value={variable.name}
                    onChange={(e) => updateVariable(index, "name", e.target.value)}
                    onBlur={() => {
                      const errors = validateVariable(variable, index);
                      setValidationErrors((prev) => ({
                        ...prev,
                        [index]: { ...prev[index], ...errors },
                      }));
                    }}
                    placeholder="e.g., customer_name"
                    required
                    disabled={
                      selectedProvider === "retell" &&
                      isDefaultRetellField(variable)
                    }
                    className={cn(
                      validationErrors[index]?.name ? "border-red-500" : "",
                      selectedProvider === "retell" &&
                        isDefaultRetellField(variable) &&
                        "bg-gray-50 cursor-not-allowed"
                    )}
                  />
                  {selectedProvider === "retell" &&
                    isDefaultRetellField(variable) && (
                      <p className="text-xs text-gray-500">
                        Default Retell field - name cannot be changed
                      </p>
                    )}
                  {validationErrors[index]?.name && (
                    <p className="text-xs text-red-500 font-medium">
                      {validationErrors[index].name}
                    </p>
                  )}
                  {!validationErrors[index]?.name && (
                    <p className="text-xs text-gray-500">
                      Use snake_case naming convention (e.g., customer_name, order_id)
                    </p>
                  )}
                </div>

                {/* Variable Description */}
                <div className="space-y-2">
                  <Label htmlFor={`description-${index}`}>Description *</Label>
                  <Textarea
                    id={`description-${index}`}
                    value={variable.description}
                    onChange={(e) =>
                      updateVariable(index, "description", e.target.value)
                    }
                    placeholder="e.g., The name of the customer"
                    rows={2}
                    required
                  />
                </div>

                {/* GHL Custom Field */}
                <div className="space-y-2">
                  <Label>Custom Field</Label>
                  <div className="flex flex-col gap-2 md:flex-row md:items-center">
                    <Popover
                      open={openFieldIndex === index}
                      onOpenChange={(open) => {
                        setOpenFieldIndex(open ? index : null);
                        setSearchTerm("");
                      }}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          className={cn(
                            "w-full justify-between md:w-72",
                            !variable.ghlCustomField && "text-gray-500",
                            isMissingOnGhl && "border-red-400 text-red-600"
                          )}
                          disabled={customFieldsLoading && !customFields.length}
                        >
                          <span className="truncate">
                            {variable.type
                              ? variable.ghlCustomField
                                ? variable.ghlCustomField.name
                                : "Select or create custom field"
                              : "Select variable type first"}
                          </span>
                          {(customFieldsLoading || customFieldsFetching) && (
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
                          {!variable.type ? (
                            <div className="px-3 py-4 text-sm text-gray-500">
                              Select a variable type to view matching custom fields.
                            </div>
                          ) : customFieldsLoading && !customFields.length ? (
                            <div className="flex items-center justify-center gap-2 py-4 text-sm text-gray-500">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Loading custom fields...
                            </div>
                          ) : filteredFields.length > 0 ? (
                            filteredFields.map((field) => (
                              <button
                                key={field.id}
                                type="button"
                                className={cn(
                                  "w-full px-3 py-2 text-left text-sm hover:bg-gray-100",
                                  variable.ghlCustomField?.id === field.id &&
                                    "bg-gray-100 font-medium"
                                )}
                                onClick={() => handleSelectCustomField(index, field)}
                              >
                                <div className="truncate">{field.name}</div>
                                {field.fieldKey && (
                                  <div className="text-xs text-gray-500">
                                    Key: {field.fieldKey}
                                  </div>
                                )}
                              </button>
                            ))
                          ) : (
                            <div className="px-3 py-4 text-sm text-gray-500">
                              No custom fields match this variable type.
                            </div>
                          )}
                        </div>
                        <div className="space-y-2 border-t p-2">
                          {variable.type && canCreateField && (
                            <Button
                              type="button"
                              variant="outline"
                              className="w-full"
                              onClick={() => handleCreateCustomField(index)}
                              disabled={isCreatingField}
                            >
                              {isCreatingField ? (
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
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            className="w-full text-sm text-gray-600 hover:text-gray-900"
                            onClick={() => customFieldsQuery.refetch()}
                            disabled={customFieldsFetching}
                          >
                            {customFieldsFetching ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Refreshing...
                              </>
                            ) : (
                              "Refresh custom fields"
                            )}
                          </Button>
                        </div>
                      </PopoverContent>
                    </Popover>
                    {variable.ghlCustomField && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleClearCustomField(index)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <X className="mr-1 h-4 w-4" />
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">
                    {variable.type
                      ? "Map this variable to a custom field. Leave empty to skip syncing."
                      : "Select a variable type to map it to a custom field."}
                  </p>
                  {isMissingOnGhl && (
                    <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        The selected custom field no longer exists.
                        Create it again or choose a different field to keep syncing
                        post-call data.
                      </span>
                    </div>
                  )}
                </div>

                {/* Choices for Enum type */}
                {variable.type === "enum" && (
                  <div className="space-y-2">
                    <Label>Choices *</Label>
                    <p className="text-xs text-gray-500 mb-2">
                      Define the possible values for this selector. At least one
                      choice is required.
                    </p>
                    {variable.choices?.map((choice, choiceIndex) => (
                      <div
                        key={choiceIndex}
                        className="flex items-center space-x-2"
                      >
                        <Input
                          value={choice}
                          onChange={(e) =>
                            updateChoice(index, choiceIndex, e.target.value)
                          }
                          onBlur={() => {
                            const errors = validateVariable(variable, index);
                            setValidationErrors((prev) => ({
                              ...prev,
                              [index]: { ...prev[index], ...errors },
                            }));
                          }}
                          placeholder="Enter choice value"
                          required
                          className={
                            validationErrors[index]?.choices
                              ? "border-red-500"
                              : ""
                          }
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => removeChoice(index, choiceIndex)}
                          disabled={variable.choices && variable.choices.length <= 1}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    {(!variable.choices || variable.choices.length === 0) && (
                      <div className="p-3 border-2 border-red-300 rounded-md bg-red-50">
                        <p className="text-xs text-red-600 font-medium">
                          At least one choice is required for enum type
                        </p>
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addChoice(index)}
                      className="w-full"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Choice
                    </Button>
                    {validationErrors[index]?.choices && (
                      <p className="text-xs text-red-500">
                        {validationErrors[index].choices}
                      </p>
                    )}
                  </div>
                )}

                {/* Examples for String type */}
                {variable.type === "string" && (
                  <div className="space-y-2">
                    <Label>Examples (Optional)</Label>
                    <p className="text-xs text-gray-500 mb-2">
                      Provide example values to help the model understand the
                      expected format
                    </p>
                    {variable.examples?.map((example, exampleIndex) => (
                      <div
                        key={exampleIndex}
                        className="flex items-center space-x-2"
                      >
                        <Input
                          value={example}
                          onChange={(e) =>
                            updateExample(index, exampleIndex, e.target.value)
                          }
                          placeholder="e.g., John Doe"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => removeExample(index, exampleIndex)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addExample(index)}
                      className="w-full"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Example
                    </Button>
                  </div>
                )}
                  </div>
                )}
              </div>
            );
          })}

          <Button type="button" variant="outline" onClick={addVariable}>
            <Plus className="h-4 w-4 mr-2" />
            Add Another Variable
          </Button>
        </div>
      )}
    </div>
  );
}

