"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Zap,
  Search,
  Settings,
  Trash2,
  MoreVertical,
  Edit,
  Copy,
  Loader2,
  ExternalLink,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFunctions, useDeleteFunction } from "@/hooks/api/useFunctions";
import { useToastContext } from "@/providers/ToastProvider";
import { FunctionTool } from "@/types/functions";
import { formatDistanceToNow } from "date-fns";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import { PROVIDER_DISPLAY_NAMES } from "@/constants/providers";

interface FunctionsListProps {
  searchQuery: string;
  onEditFunction: (functionTool: FunctionTool) => void;
  onCreateFunction: () => void;
}

export function FunctionsList({
  searchQuery,
  onEditFunction,
  onCreateFunction,
}: FunctionsListProps) {
  const { data: functionsData, isLoading, error } = useFunctions();
  const deleteFunctionMutation = useDeleteFunction();
  const { success, error: showError } = useToastContext();
  const [deletingFunctionId, setDeletingFunctionId] = useState<string | null>(
    null
  );

  const functions = functionsData?.data?.tools || [];
  const selectedProvider = functionsData?.data?.selectedProvider;

  // Filter functions based on search query
  const filteredFunctions = functions.filter(
    (func) =>
      func.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      func.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDeleteFunction = async (
    functionId: string,
    functionName: string
  ) => {
    if (
      window.confirm(
        `Are you sure you want to delete "${functionName}"? This will remove it from all linked agents and cannot be undone.`
      )
    ) {
      try {
        setDeletingFunctionId(functionId);
        const result = await deleteFunctionMutation.mutateAsync(functionId);
        success(
          `Function "${functionName}" deleted successfully. Removed from ${result.data.removedFromAgents} agents.`
        );
      } catch (err: any) {
        const errorMessage = handleApiError(err, getErrorMessage("delete"));
        showError(errorMessage);
      } finally {
        setDeletingFunctionId(null);
      }
    }
  };

  const handleDuplicateFunction = (func: FunctionTool) => {
    // Create a copy of the function with a new name
    const { id, createdAt, updatedAt, linkedToAgents, ...functionData } = func;
    const duplicatedFunction = {
      ...functionData,
      name: `${func.name} (Copy)`,
    };
    // Pass the duplicated data to create a new function
    onEditFunction(duplicatedFunction as any);
  };

  const getProviderBadgeColor = (provider: string) => {
    return provider === "retell"
      ? "bg-blue-100 text-blue-800"
      : "bg-purple-100 text-purple-800";
  };

  const getFunctionUrl = (func: FunctionTool) => {
    if (func.provider === "retell") {
      return func.url;
    } else if (func.provider === "vapi" && func.server) {
      return func.server.url;
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600">Loading functions...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="text-red-500 mb-2">Failed to load functions</div>
          <p className="text-gray-600 text-sm">
            Please try refreshing the page
          </p>
        </CardContent>
      </Card>
    );
  }

  if (filteredFunctions.length === 0) {
    if (searchQuery) {
      return (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Search className="w-12 h-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No functions found
            </h3>
            <p className="text-gray-600 text-center mb-4">
              No functions match your search for "{searchQuery}"
            </p>
            <Button variant="outline" onClick={() => window.location.reload()}>
              Clear search
            </Button>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16">
          <div className="flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
            <Zap className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No function tools yet
          </h3>
          <p className="text-gray-600 text-center mb-6 max-w-md">
            Get started by creating your first function tool. Functions allow
            your AI agents to call external APIs and perform custom actions
            during conversations.
          </p>
          <Button onClick={onCreateFunction}>
            <Zap className="h-4 w-4 mr-2" />
            Create Your First Function
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Provider Info */}
      {selectedProvider && (
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span>Using provider:</span>
          <Badge variant="outline" className="capitalize">
            {selectedProvider}
          </Badge>
        </div>
      )}

      {/* Functions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredFunctions.map((func) => (
          <Card key={func.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-purple-600" />
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">{func.name}</CardTitle>
                      {func.isBuiltIn && (
                        <Badge variant="secondary" className="text-xs">
                          Built-in
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="text-xs">
                      {
                        PROVIDER_DISPLAY_NAMES[
                          func.provider as keyof typeof PROVIDER_DISPLAY_NAMES
                        ]
                      }{" "}
                      • {func.linkedToAgents.length} agents
                    </CardDescription>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      disabled={deletingFunctionId === func.id}
                    >
                      {deletingFunctionId === func.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <MoreVertical className="h-4 w-4" />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => onEditFunction(func)}
                      disabled={func.isBuiltIn}
                    >
                      <Edit className="h-4 w-4 mr-2" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleDuplicateFunction(func)}
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => handleDeleteFunction(func.id, func.name)}
                      className="text-red-600"
                      disabled={
                        deletingFunctionId === func.id || func.isBuiltIn
                      }
                    >
                      {deletingFunctionId === func.id ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4 mr-2" />
                      )}
                      {deletingFunctionId === func.id
                        ? "Deleting..."
                        : "Delete"}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-3">
                {/* Status and Provider */}
                <div className="flex items-center justify-between">
                  <Badge
                    variant={func.isActive ? "default" : "secondary"}
                    className={
                      func.isActive ? "bg-green-100 text-green-800" : ""
                    }
                  >
                    {func.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={getProviderBadgeColor(func.provider)}
                  >
                    {
                      PROVIDER_DISPLAY_NAMES[
                        func.provider as keyof typeof PROVIDER_DISPLAY_NAMES
                      ]
                    }
                  </Badge>
                </div>

                {/* Description */}
                <div>
                  <p className="text-xs text-gray-500 mb-1">Description:</p>
                  <p className="text-sm text-gray-700 line-clamp-2">
                    {func.description}
                  </p>
                </div>

                {/* URL */}
                {getFunctionUrl(func) && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Endpoint:</p>
                    <div className="flex items-center gap-1">
                      <p className="text-sm text-gray-700 truncate flex-1">
                        {getFunctionUrl(func)}
                      </p>
                      <ExternalLink className="h-3 w-3 text-gray-400" />
                    </div>
                  </div>
                )}

                {/* Configuration Summary */}
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span>
                    Updated:{" "}
                    {formatDistanceToNow(new Date(func.updatedAt), {
                      addSuffix: true,
                    })}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => onEditFunction(func)}
                  >
                    <Settings className="h-3 w-3 mr-1" />
                    Configure
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
