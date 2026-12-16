"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Loader2, MoreVertical, Pencil, Trash2, User } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  useStructuredOutputs,
  useDeleteStructuredOutput,
} from "@/hooks/api/useStructuredOutputs";
import { StructuredOutput } from "@/types/structuredOutputs";
import { StructuredOutputFormDialog } from "./StructuredOutputFormDialog";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format } from "date-fns";

export function StructuredOutputsPage() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingOutput, setEditingOutput] = useState<StructuredOutput | null>(null);
  const { data, isLoading, error } = useStructuredOutputs();
  const deleteMutation = useDeleteStructuredOutput();
  const { success: showSuccess, error: showError } = useToastContext();

  const structuredOutputs = data?.data || [];

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this structured output?")) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(id);
      showSuccess("Structured output deleted successfully");
    } catch (error) {
      const message = handleApiError(error, "Failed to delete structured output");
      showError(message);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="p-6">
          <p className="text-red-600">
            Failed to load structured outputs. Please try again.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 p-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Post Call Analysis</h1>
          <p className="text-gray-600 mt-2">
            Manage VAPI Structured Outputs to extract structured data from calls
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Structured Output
        </Button>
      </div>

      {/* Structured Outputs Table */}
      {structuredOutputs.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <p className="text-gray-500 mb-4">
              No structured outputs created yet
            </p>
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Structured Output
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-gray-900">Name</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-900">Type</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-900">Assistants</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-900">Updated</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-900">Actions</th>
              </tr>
            </thead>
            <tbody>
              {structuredOutputs.map((output) => {
                const schemaType = output.schema?.type || "object";
                const assistantsCount = output.assistantIds?.length || 0;
                const updatedDate = output.updatedAt ? new Date(output.updatedAt) : new Date();

                return (
                  <tr
                    key={output.id}
                    className="hover:bg-gray-50 transition-colors border-b border-gray-100"
                  >
                    <td className="px-4 py-3">
                      <span className="font-medium text-gray-900">{output.name}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-1.5 inline-block"></span>
                        {schemaType.charAt(0).toUpperCase() + schemaType.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-gray-600">
                        <User className="h-4 w-4" />
                        <span>{assistantsCount}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {format(updatedDate, "MMM d, yyyy")}
                    </td>
                    <td className="px-4 py-3">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditingOutput(output)}>
                            <Pencil className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDelete(output.id)}
                            className="text-red-600"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Dialog */}
      <StructuredOutputFormDialog
        open={createDialogOpen || editingOutput !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreateDialogOpen(false);
            setEditingOutput(null);
          }
        }}
        editingOutput={editingOutput}
      />
    </div>
  );
}

