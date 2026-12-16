"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Bot,
  Search,
  Plus,
  Loader2,
  AlertTriangle,
  GitMerge,
  Save,
  Trash2,
  Code,
  Settings,
  Info,
} from "lucide-react";
import {
  useFunctions,
  useDeleteFunction,
  useCreateFunction,
  useUpdateFunction,
} from "@/hooks/api/useFunctions";
import { useClientSettings } from "@/hooks/api/useClientSettings";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import {
  FunctionTool,
  CreateFunctionRequest,
  UpdateFunctionRequest,
} from "@/types/functions";
import { BasicFunctionForm } from "./forms/BasicFunctionForm";
import { ParametersForm } from "./forms/ParametersForm";
import { AdvancedFunctionForm } from "./forms/AdvancedFunctionForm";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useFunctionForm } from "@/hooks/useFunctionForm";
import { useSubscriptionStatus } from "@/hooks/api/useSubscription";
import { PlansSelectionDialog } from "../plans/PlansSelectionDialog";

export function FunctionsPageLayout() {
  const { data: functionsData, isLoading: functionsLoading } = useFunctions();
  const { data: clientSettingsData } = useClientSettings();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFunctionId, setSelectedFunctionId] = useState<string | null>(
    null
  );
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [currentFormData, setCurrentFormData] = useState<any>(null);

  const functions = functionsData?.data.tools || [];
  // Use client settings to get the client's own provider, fallback to functions data
  const selectedProvider = clientSettingsData?.data?.agency?.selectedProvider || functionsData?.data.selectedProvider;

  // Plans dialog state
  const [plansDialogOpen, setPlansDialogOpen] = useState(false);


  const handleBuyPlan = () => {
    setPlansDialogOpen(true);
  };

  // Subscription status for footer card
  const { data: subscriptionData, isLoading: subscriptionLoading } = useSubscriptionStatus();
  const subscription = subscriptionData?.subscription;

  const filteredFunctions = functions.filter(
    (func) =>
      // Show built-in tools for Retell provider, exclude for others
      (!func.isBuiltIn) &&
      // Apply search filter
      (func.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (func.description &&
          func.description.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  const selectedFunction: FunctionTool | null =
    (selectedFunctionId
      ? functions.find((func) => func.id === selectedFunctionId)
      : null) || null;

  useEffect(() => {
    if (!selectedFunctionId && !isCreatingNew && filteredFunctions.length > 0) {
      setSelectedFunctionId(filteredFunctions[0].id);
    }
  }, [filteredFunctions, selectedFunctionId, isCreatingNew]);

  const handleCreateNew = () => {
    setIsCreatingNew(true);
    setSelectedFunctionId(null);
    setCurrentFormData(null);
  };

  const handleSelectFunction = (functionId: string) => {
    setSelectedFunctionId(functionId);
    setIsCreatingNew(false);
    setCurrentFormData(null);
  };

  const handleCancelCreate = () => {
    setIsCreatingNew(false);
    setCurrentFormData(null);
    if (filteredFunctions.length > 0) {
      setSelectedFunctionId(filteredFunctions[0].id);
    }
  };

  const handleFunctionCreated = (newFunction: FunctionTool) => {
    setIsCreatingNew(false);
    setSelectedFunctionId(newFunction.id);
    setCurrentFormData(null);
  };

  const handleFunctionUpdated = (updatedFunction: FunctionTool) => {
    // Handled by react-query
  };

  const handleFunctionDeleted = () => {
    setSelectedFunctionId(null);
  };

  const handleFormDataChange = (formData: any) => {
    setCurrentFormData(formData);
  };

  if (functionsLoading) {
    return (
      <div className="flex h-full items-center justify-center border border-white/20">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
          <span className="text-lg text-gray-600">Loading functions...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gray-50 border border-white/20">
      {/* Left Sidebar - Functions List */}
      <div className="w-80 border-r border-gray-200 flex flex-col bg-white">
        {/* Header */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Functions</h2>

            <Button size="sm" onClick={subscription ? handleCreateNew : handleBuyPlan}>
              <Plus className="h-4 w-4 mr-1" />
              New
            </Button>

          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search functions..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Functions List */}
        <div className="flex-1 overflow-y-auto">
          {filteredFunctions.length === 0 && !isCreatingNew ? (
            <div className="p-6 text-center">
              <GitMerge className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">No functions found</p>
              <Button onClick={subscription ? handleCreateNew : handleBuyPlan} size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Function
              </Button>
            </div>
          ) : (
            <div className="p-2">
              {isCreatingNew && (
                <div className="p-3 mb-2 bg-primary-50 border-2 border-primary-200 rounded-lg">
                  <div className="flex items-center gap-2">
                    <GitMerge className="h-4 w-4 text-primary-600" />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-primary-900 truncate">
                        {currentFormData?.name || "New Function"}
                      </div>
                      <div className="text-xs text-primary-600 truncate">
                        {currentFormData?.description ||
                          "Configure your function"}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {filteredFunctions.map((func) => (
                <div
                  key={func.id}
                  className={`p-3 mb-2 rounded-lg cursor-pointer transition-colors ${selectedFunctionId === func.id && !isCreatingNew
                      ? "bg-primary-50 border-2 border-primary-200"
                      : "hover:bg-gray-50 border-2 border-transparent"
                    }`}
                  onClick={() => handleSelectFunction(func.id)}
                >
                  <div className="flex items-center gap-2">
                    <GitMerge
                      className={`h-4 w-4 ${selectedFunctionId === func.id && !isCreatingNew
                          ? "text-primary-600"
                          : "text-gray-600"
                        }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-900 truncate">
                        {func.name}
                      </div>
                      <div className="text-xs text-gray-500 truncate">
                        {func.description}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {selectedFunction || isCreatingNew ? (
          <FunctionDetailsPanel
            func={selectedFunction}
            isCreatingNew={isCreatingNew}
            onCancelCreate={handleCancelCreate}
            onFunctionCreated={handleFunctionCreated}
            onFunctionUpdated={handleFunctionUpdated}
            onFunctionDeleted={handleFunctionDeleted}
            onFormDataChange={handleFormDataChange}
            selectedProvider={selectedProvider}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <GitMerge className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Select a function to get started
              </h3>
              <p className="text-gray-600 mb-4">
                Choose a function from the sidebar or create a new one
              </p>
              <Button onClick={subscription ? handleCreateNew : handleBuyPlan}>
                <Plus className="h-4 w-4 mr-2" />
                Create New Function
              </Button>
            </div>
          </div>
        )}
      </div>
      <PlansSelectionDialog
        open={plansDialogOpen}
        onOpenChange={setPlansDialogOpen}
      />
    </div>
  );
}

interface FunctionDetailsPanelProps {
  func: FunctionTool | null;
  isCreatingNew: boolean;
  onCancelCreate: () => void;
  onFunctionCreated: (func: FunctionTool) => void;
  onFunctionUpdated: (func: FunctionTool) => void;
  onFunctionDeleted: () => void;
  onFormDataChange?: (formData: any) => void;
  selectedProvider: "vapi" | "retell" | undefined;
}

function FunctionDetailsPanel({
  func,
  isCreatingNew,
  onCancelCreate,
  onFunctionCreated,
  onFunctionUpdated,
  onFunctionDeleted,
  onFormDataChange,
  selectedProvider,
}: FunctionDetailsPanelProps) {
  const createFunctionMutation = useCreateFunction();
  const updateFunctionMutation = useUpdateFunction();
  const deleteFunctionMutation = useDeleteFunction();
  const { success, error: showError } = useToastContext();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const [activeSection, setActiveSection] = useState("basic");
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const {
    formData,
    updateFormField,
    parameters,
    addParameter,
    removeParameter,
    updateParameter,
    getFinalFormData,
  } = useFunctionForm({
    editingFunction: func,
    selectedProvider,
    open: true,
  });

  const functionName = isCreatingNew
    ? formData.name || "New Function"
    : func?.name || "Unknown Function";

  const functionId = isCreatingNew ? "Creating..." : func?.id || "N/A";

  const isLoading =
    createFunctionMutation.isPending ||
    updateFunctionMutation.isPending ||
    deleteFunctionMutation.isPending;

  useEffect(() => {
    if (onFormDataChange) {
      onFormDataChange(formData);
    }
  }, [formData, onFormDataChange]);

  const observerCallback = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveSection(entry.target.id);
        }
      });
    },
    []
  );

  useEffect(() => {
    const observer = new IntersectionObserver(observerCallback, {
      root: scrollContainerRef.current,
      rootMargin: "-40% 0px -60% 0px",
      threshold: 0,
    });

    const currentRefs = sectionRefs.current;
    Object.values(currentRefs).forEach((ref) => {
      if (ref) observer.observe(ref);
    });

    return () => {
      Object.values(currentRefs).forEach((ref) => {
        if (ref) observer.unobserve(ref);
      });
    };
  }, [observerCallback]);

  const handleCreateFunction = async () => {
    try {
      const finalData = getFinalFormData();
      const newFunc = await createFunctionMutation.mutateAsync(finalData);
      const funcName =
        "name" in finalData ? finalData.name : finalData.function.name;
      success(`Function "${funcName}" created successfully.`);
      onFunctionCreated(newFunc.data.tool);
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("create"));
      showError(errorMessage);
    }
  };

  const handleUpdateFunction = async () => {
    if (!func) return;
    try {
      const finalData = getFinalFormData();
      const updatedFunc = await updateFunctionMutation.mutateAsync({
        toolId: func.id,
        data: finalData,
      });
      success(`Function "${func.name}" updated successfully.`);
      onFunctionUpdated(updatedFunc.data.tool);
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("update"));
      showError(errorMessage);
    }
  };

  const handleDeleteFunction = async () => {
    if (!func) return;
    try {
      await deleteFunctionMutation.mutateAsync(func.id);
      success(`Function "${func.name}" deleted successfully.`);
      onFunctionDeleted();
    } catch (err: any) {
      const errorMessage = handleApiError(err, getErrorMessage("delete"));
      showError(errorMessage);
    } finally {
      setIsDeleteDialogOpen(false);
    }
  };

  const handleNavClick = (id: string) => {
    sectionRefs.current[id]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  // Move navigationItems here so it can access selectedProvider
  const navigationItems = [
    { id: "basic", label: "Basic Info", icon: Info },
    { id: "parameters", label: "Parameters", icon: Code },
    ...(selectedProvider === "retell"
      ? [{ id: "advanced", label: "Advanced", icon: Settings }]
      : []),
  ];

  return (
    <>
      <div className="bg-white border-b border-gray-200">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {functionName}
              </h1>
              <p className="text-sm text-gray-500">ID: {functionId}</p>
            </div>
            <div className="flex items-center gap-2">
              {isCreatingNew ? (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onCancelCreate}
                    disabled={isLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleCreateFunction}
                    disabled={isLoading}
                  >
                    {isLoading && (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    )}
                    Create Function
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setIsDeleteDialogOpen(true)}
                    disabled={isLoading}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleUpdateFunction}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Update
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="px-6">
          <div className="flex items-center gap-4">
            {navigationItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`flex items-center gap-2 py-3 border-b-2 transition-all duration-200 ease-in-out ${activeSection === item.id
                    ? "border-primary-500 text-primary-700"
                    : "border-transparent text-gray-500 hover:text-gray-900"
                  }`}
              >
                <item.icon
                  className={`h-4 w-4 transition-colors duration-200 ${activeSection === item.id
                      ? "text-primary-500"
                      : "text-gray-500"
                    }`}
                />
                <span className="text-sm font-medium">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-6 space-y-6"
      >
        <section
          id="basic"
          ref={(el) => {
            sectionRefs.current["basic"] = el;
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>
                Configure the function's name and description.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BasicFunctionForm
                formData={formData}
                onFieldChange={updateFormField}
                selectedProvider={selectedProvider || "vapi"}
              />
            </CardContent>
          </Card>
        </section>

        <section
          id="parameters"
          ref={(el) => {
            sectionRefs.current["parameters"] = el;
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Parameters</CardTitle>
              <CardDescription>
                Define the parameters your function accepts.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ParametersForm
                parameters={parameters}
                onAddParameter={addParameter}
                onRemoveParameter={removeParameter}
                onUpdateParameter={updateParameter}
              />
            </CardContent>
          </Card>
        </section>

        {/* Only show Advanced section for retell */}
        {selectedProvider === "retell" && (
          <section
            id="advanced"
            ref={(el) => {
              sectionRefs.current["advanced"] = el;
            }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Advanced Settings</CardTitle>
                <CardDescription>
                  Optional advanced configuration for your function.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AdvancedFunctionForm
                  formData={formData}
                  onFieldChange={updateFormField}
                  selectedProvider={selectedProvider || "vapi"}
                />
              </CardContent>
            </Card>
          </section>
        )}
      </div>

      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              function named{" "}
              <span className="font-bold">{func?.name || ""}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteFunction}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
