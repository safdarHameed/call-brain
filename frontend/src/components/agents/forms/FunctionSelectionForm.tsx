import { useState, useRef, useEffect, useMemo } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CreateAgentRequest } from "@/types/agents";
import { FunctionTool } from "@/types/functions";

// Extended type for grouped functions
type GroupedFunction =
  | FunctionTool
  | {
    id: string;
    name: string;
    description: string;
    isBuiltIn: boolean;
    isCalendarGroup: boolean;
    originalFunctions: FunctionTool[];
  };
import { useFunctions } from "@/hooks/api/useFunctions";
import {
  Zap,
  Search,
  Info,
  ExternalLink,
  X,
  Check,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PROVIDER_DISPLAY_NAMES } from "@/constants/providers";

interface FunctionSelectionFormProps {
  formData: CreateAgentRequest;
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
}

export function FunctionSelectionForm({
  formData,
  onFieldChange,
}: FunctionSelectionFormProps) {
  const { data: functionsData, isLoading } = useFunctions();
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  const availableFunctions = functionsData?.data?.tools || [];
  const selectedFunctionIds = formData.toolIds || [];

  // Calendar functions that should be grouped together
  const calendarFunctionNames = [
    "book_appointment",
    "check_availability",
    "bookAppointment",
    "checkAvailability",
  ];

  // Group calendar functions into a single entry
  const groupedFunctions: GroupedFunction[] = useMemo(() => {
    const calendarFunctions = availableFunctions.filter((func) =>
      calendarFunctionNames.includes(func.name)
    );

    if (calendarFunctions.length === 0) return availableFunctions;

    // Create a combined calendar function entry
    const combinedCalendarFunction = {
      id: "calendar_group",
      name: "Appointment Booking",
      description:
        "Check availability and book appointments with your calendar integration",
      isBuiltIn: true,
      isCalendarGroup: true,
      originalFunctions: calendarFunctions,
    };

    // Replace individual calendar functions with the combined one
    const nonCalendarFunctions = availableFunctions.filter(
      (func) => !calendarFunctionNames.includes(func.name)
    );

    return [combinedCalendarFunction, ...nonCalendarFunctions];
  }, [availableFunctions]);

  // Filter functions based on search query
  const filteredFunctions = groupedFunctions.filter(
    (func) =>
      func.name.toLowerCase().includes(searchValue.toLowerCase()) ||
      func.description.toLowerCase().includes(searchValue.toLowerCase())
  );

  // Split functions into built-in and custom
  const builtInFunctions = filteredFunctions.filter((func) => func.isBuiltIn);
  const customFunctions = filteredFunctions.filter((func) => !func.isBuiltIn);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleFunctionToggle = (functionId: string) => {
    const currentIds = formData.toolIds || [];
    const clickedFunction = groupedFunctions.find(
      (func) => func.id === functionId
    );

    // Check if this is the calendar group
    if (
      clickedFunction &&
      "isCalendarGroup" in clickedFunction &&
      clickedFunction.isCalendarGroup
    ) {
      // Handle calendar functions as a group
      const calendarFunctionIds = clickedFunction.originalFunctions.map(
        (func: FunctionTool) => func.id
      );

      // Check if any calendar function is currently selected
      const anyCalendarSelected = calendarFunctionIds.some((id) =>
        currentIds.includes(id)
      );

      let newIds;
      if (anyCalendarSelected) {
        // Remove all calendar functions
        newIds = currentIds.filter((id) => !calendarFunctionIds.includes(id));
      } else {
        // Add all calendar functions
        newIds = [...new Set([...currentIds, ...calendarFunctionIds])];
      }
      onFieldChange("toolIds", newIds);
    } else {
      // Handle non-calendar functions normally
      const isSelected = currentIds.includes(functionId);
      const newIds = isSelected
        ? currentIds.filter((id) => id !== functionId)
        : [...currentIds, functionId];
      onFieldChange("toolIds", newIds);
    }
  };

 const handleSelectAll = () => {
  const currentIds = formData.toolIds || [];
  
  // Get all function IDs, but handle calendar group specially
  const allFunctionIds = filteredFunctions.reduce((ids, func) => {
    if ("isCalendarGroup" in func && func.isCalendarGroup) {
      // For calendar group, add individual function IDs
      const calendarFunctionIds = func.originalFunctions.map(f => f.id);
      return [...ids, ...calendarFunctionIds];
    } else {
      // For other functions, add the function ID directly
      return [...ids, func.id];
    }
  }, [] as string[]);
  
  const newIds = [...new Set([...currentIds, ...allFunctionIds])]; // Remove duplicates
  onFieldChange("toolIds", newIds);
};

  const handleDeselectAll = () => {
    onFieldChange("toolIds", []);
  };

  const getSelectedFunctions = () => {
    const selectedFunctions = availableFunctions.filter((func) =>
      formData.toolIds?.includes(func.id)
    );

    // Check if any calendar functions are selected
    const selectedCalendarFunctions = selectedFunctions.filter((func) =>
      calendarFunctionNames.includes(func.name)
    );

    if (selectedCalendarFunctions.length > 0) {
      // Replace calendar functions with grouped entry
      const nonCalendarSelected = selectedFunctions.filter(
        (func) => !calendarFunctionNames.includes(func.name)
      );

      const groupedCalendarFunction = {
        id: "calendar_group",
        name: "Appointment Booking",
        description:
          "Check availability and book appointments with your calendar integration",
        isBuiltIn: true,
        isCalendarGroup: true,
        originalFunctions: selectedCalendarFunctions,
      };

      return [groupedCalendarFunction, ...nonCalendarSelected];
    }

    return selectedFunctions;
  };

  const removeFunction = (functionId: string) => {
    const currentIds = formData.toolIds || [];

    // If removing the calendar group, remove all calendar functions
    if (functionId === "calendar_group") {
      const newIds = currentIds.filter((id) => {
        const func = availableFunctions.find((f) => f.id === id);
        return !func || !calendarFunctionNames.includes(func.name);
      });
      onFieldChange("toolIds", newIds);
    } else {
      // Remove individual function normally
      const newIds = currentIds.filter((id) => id !== functionId);
      onFieldChange("toolIds", newIds);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          <span className="ml-2 text-gray-600">Loading functions...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Function Selection Dropdown */}
      <div className="space-y-4">
        <div>
          <Label className="text-sm font-medium">Select Functions</Label>
          <p className="text-xs text-gray-500 mt-1">
            Choose function tools that your agent can use during conversations
          </p>
        </div>

        <div className="relative" ref={dropdownRef}>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(!open)}
            className="w-full justify-between"
          >
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              <span>
                {getSelectedFunctions().length === 0
                  ? "Search and select functions..."
                  : `${getSelectedFunctions().length} function${getSelectedFunctions().length !== 1 ? "s" : ""
                  } selected`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">
                {groupedFunctions.length} available
              </Badge>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform",
                  open && "rotate-180"
                )}
              />
            </div>
          </Button>

          {open && (
            <div className="absolute top-full left-0 right-0 z-50 mt-2 bg-white border border-gray-200 rounded-md shadow-lg max-h-96 overflow-auto">
              {/* Search Input */}
              <div className="p-3 border-b">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search functions..."
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Controls */}
              {filteredFunctions.length > 0 && (
                <div className="p-2 border-b bg-gray-50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">
                      {filteredFunctions.length} function
                      {filteredFunctions.length !== 1 ? "s" : ""} found
                    </span>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleSelectAll}
                        className="h-6 px-2 text-xs"
                      >
                        Select All
                      </Button>
                      {selectedFunctionIds.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleDeselectAll}
                          className="h-6 px-2 text-xs"
                        >
                          Clear All
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Functions List - Scrollable */}
              <div className="max-h-80 overflow-y-auto">
                {filteredFunctions.length === 0 ? (
                  <div className="text-center py-6">
                    <Search className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm text-gray-500">No functions found</p>
                    <p className="text-xs text-gray-400">
                      Try adjusting your search terms
                    </p>
                  </div>
                ) : (
                  <div className="p-1">
                    {/* Built-in Functions Section */}
                    {builtInFunctions.length > 0 && (
                      <>
                        <div className="px-3 py-2 text-xs font-semibold text-blue-600 bg-blue-50 border-b">
                          Built-in Functions ({builtInFunctions.length})
                        </div>
                        {builtInFunctions.map((func) => {
                          // For calendar group, check if any of the original functions are selected
                          const isSelected =
                            "isCalendarGroup" in func && func.isCalendarGroup
                              ? func.originalFunctions.some(
                                (originalFunc: FunctionTool) =>
                                  selectedFunctionIds.includes(
                                    originalFunc.id
                                  )
                              )
                              : selectedFunctionIds.includes(func.id);

                          const isCalendarFunction =
                            "isCalendarGroup" in func && func.isCalendarGroup;
                          return (
                            <div
                              key={func.id}
                              onClick={() => handleFunctionToggle(func.id)}
                              className={cn(
                                "flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 rounded-sm",
                                isCalendarFunction &&
                                "bg-amber-50 border-l-4 border-amber-400"
                              )}
                            >
                              <div
                                className={cn(
                                  "h-4 w-4 rounded border-2 flex items-center justify-center flex-shrink-0",
                                  isSelected
                                    ? "bg-primary-500 border-primary-500"
                                    : "border-gray-300"
                                )}
                              >
                                {isSelected && (
                                  <Check className="h-3 w-3 text-white" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="font-medium text-sm truncate">
                                    {func.name}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-xs bg-blue-50 text-blue-700 border-blue-200"
                                  >
                                    Built In
                                  </Badge>
                                  {isCalendarFunction && (
                                    <Badge
                                      variant="outline"
                                      className="text-xs bg-amber-50 text-amber-700 border-amber-200"
                                    >
                                      Calendar Group
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-gray-600 line-clamp-2">
                                  {func.description}
                                </p>
                                {!isCalendarFunction &&
                                  "parameters" in func && (
                                    <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                                      <div className="flex items-center gap-1">
                                        <Info className="h-3 w-3" />
                                        <span>
                                          {func.parameters?.properties
                                            ? Object.keys(
                                              func.parameters.properties
                                            ).length
                                            : 0}{" "}
                                          parameters
                                        </span>
                                      </div>
                                      {"linkedToAgents" in func &&
                                        func.linkedToAgents && (
                                          <div className="flex items-center gap-1">
                                            <Zap className="h-3 w-3" />
                                            <span>
                                              Used by{" "}
                                              {func.linkedToAgents.length} agent
                                              {func.linkedToAgents.length !== 1
                                                ? "s"
                                                : ""}
                                            </span>
                                          </div>
                                        )}
                                    </div>
                                  )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}

                    {/* Divider between sections */}
                    {builtInFunctions.length > 0 &&
                      customFunctions.length > 0 && (
                        <div className="mx-3 my-2 h-px bg-gray-200" />
                      )}

                    {/* Custom Functions Section */}
                    {customFunctions.length > 0 && (
                      <>
                        <div className="px-3 py-2 text-xs font-semibold text-gray-600 bg-gray-50 border-b">
                          Custom Functions ({customFunctions.length})
                        </div>
                        {customFunctions.map((func) => {
                          const isSelected = selectedFunctionIds.includes(
                            func.id
                          );
                          return (
                            <div
                              key={func.id}
                              onClick={() => handleFunctionToggle(func.id)}
                              className="flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 rounded-sm"
                            >
                              <div
                                className={cn(
                                  "h-4 w-4 rounded border-2 flex items-center justify-center flex-shrink-0",
                                  isSelected
                                    ? "bg-primary-500 border-primary-500"
                                    : "border-gray-300"
                                )}
                              >
                                {isSelected && (
                                  <Check className="h-3 w-3 text-white" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="font-medium text-sm truncate">
                                    {func.name}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-xs bg-green-50 text-green-700 border-green-200"
                                  >
                                    Custom
                                  </Badge>
                                </div>
                                <p className="text-xs text-gray-600 line-clamp-2">
                                  {func.description}
                                </p>
                                {"parameters" in func && (
                                  <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                                    <div className="flex items-center gap-1">
                                      <Info className="h-3 w-3" />
                                      <span>
                                        {func.parameters?.properties
                                          ? Object.keys(
                                            func.parameters.properties
                                          ).length
                                          : 0}{" "}
                                        parameters
                                      </span>
                                    </div>
                                    {"linkedToAgents" in func &&
                                      func.linkedToAgents && (
                                        <div className="flex items-center gap-1">
                                          <Zap className="h-3 w-3" />
                                          <span>
                                            Used by {func.linkedToAgents.length}{" "}
                                            agent
                                            {func.linkedToAgents.length !== 1
                                              ? "s"
                                              : ""}
                                          </span>
                                        </div>
                                      )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selected Functions Display */}
      {selectedFunctionIds.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">
              Selected Functions ({getSelectedFunctions().length})
            </Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDeselectAll}
              className="h-6 px-2 text-xs"
            >
              Clear All
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {getSelectedFunctions().map((func) => (
              <Badge
                key={func.id}
                variant="secondary"
                className="bg-primary-100 text-primary-800 border-primary-200 hover:bg-primary-200 transition-colors flex items-center gap-1 max-w-xs"
              >
                <Zap className="h-3 w-3" />
                <span className="truncate">{func.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeFunction(func.id);
                  }}
                  className="h-4 w-4 p-0 ml-1 text-primary-600 hover:text-red-500 hover:bg-red-100 rounded-full"
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {groupedFunctions.length === 0 && (
        <Card>
          <CardContent className="text-center py-8">
            <Zap className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No Functions Available
            </h3>
            <p className="text-gray-500 mb-4">
              Create function tools first to assign them to your agent
            </p>
            <Button variant="outline" asChild>
              <a href="/functions" className="flex items-center space-x-2">
                <ExternalLink className="h-4 w-4" />
                <span>Go to Functions</span>
              </a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Help Text */}
      <div className="text-xs text-gray-500 space-y-1">
        <p>
          <strong>Tip:</strong> Functions allow your agent to perform specific
          actions during conversations, such as retrieving data, making API
          calls, or processing information.
        </p>
        <p>
          Selected functions will be available to your agent when it needs to
          perform tasks during calls.
        </p>
      </div>
    </div>
  );
}
