"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  KnowledgeBaseFormData,
  VAPIKnowledgeBaseItem,
} from "@/types/knowledgebase";
import { useFiles } from "@/hooks/api/useFiles";
import {
  Database,
  Plus,
  Trash2,
  FileText,
  AlertCircle,
  Info,
} from "lucide-react";
import { PROVIDER_SETTINGS_LABELS } from "@/constants/providers";

interface VAPISettingsFormProps {
  formData: KnowledgeBaseFormData;
  onFieldChange: (field: keyof KnowledgeBaseFormData, value: any) => void;
  onAddVAPIKnowledgeBase: () => void;
  onRemoveVAPIKnowledgeBase: (index: number) => void;
  onUpdateVAPIKnowledgeBase: (index: number, kb: VAPIKnowledgeBaseItem) => void;
  onUpdateVAPIKBFiles: (kbIndex: number, fileIds: string[]) => void;
  validation: {
    errors: Record<string, string>;
    isValid: boolean;
  };
}

export function VAPISettingsForm({
  formData,
  onFieldChange,
  onAddVAPIKnowledgeBase,
  onRemoveVAPIKnowledgeBase,
  onUpdateVAPIKnowledgeBase,
  onUpdateVAPIKBFiles,
  validation,
}: VAPISettingsFormProps) {
  const { data: filesData } = useFiles();
  const files = filesData?.data?.files || [];

  const [selectedKBFiles, setSelectedKBFiles] = useState<
    Record<number, Set<string>>
  >({});

  // Sync selectedKBFiles with formData.knowledgeBases
  useEffect(() => {
    const newSelectedKBFiles = formData.knowledgeBases.reduce(
      (acc, kb, index) => {
        acc[index] = new Set(kb.fileIds);
        return acc;
      },
      {} as Record<number, Set<string>>
    );
    setSelectedKBFiles(newSelectedKBFiles);
  }, [formData.knowledgeBases]);

  const handleKBFileToggle = (kbIndex: number, fileId: string) => {
    const currentSelected = selectedKBFiles[kbIndex] || new Set();
    const newSelected = new Set(currentSelected);

    if (newSelected.has(fileId)) {
      newSelected.delete(fileId);
    } else {
      newSelected.add(fileId);
    }

    setSelectedKBFiles((prev) => ({
      ...prev,
      [kbIndex]: newSelected,
    }));

    onUpdateVAPIKBFiles(kbIndex, Array.from(newSelected));
  };

  const updateKnowledgeBase = (
    index: number,
    field: keyof VAPIKnowledgeBaseItem,
    value: any
  ) => {
    const kb = formData.knowledgeBases[index];
    const updatedKB = { ...kb, [field]: value };
    onUpdateVAPIKnowledgeBase(index, updatedKB);
  };

  const getFileIcon = (mimetype: string) => {
    if (mimetype.includes("pdf"))
      return <FileText className="h-4 w-4 text-red-500" />;
    if (mimetype.includes("text"))
      return <FileText className="h-4 w-4 text-blue-500" />;
    if (mimetype.includes("json"))
      return <FileText className="h-4 w-4 text-green-500" />;
    if (mimetype.includes("csv"))
      return <FileText className="h-4 w-4 text-orange-500" />;
    if (mimetype.includes("word") || mimetype.includes("document"))
      return <FileText className="h-4 w-4 text-blue-600" />;
    return <FileText className="h-4 w-4 text-gray-500" />;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="space-y-6">
      {/* AI Platform Info */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-4">
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 text-blue-600 mt-0.5" />
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-1">
                AI Knowledge Base Configuration
              </p>
              <p>
                This AI platform supports multiple knowledge bases within a
                single query tool. You can create either a single knowledge base
                or multiple sub-knowledge bases.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Multiple Knowledge Bases */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Knowledge Bases
          </CardTitle>
          <CardDescription>
            Configure multiple knowledge bases for this AI query tool
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {formData.knowledgeBases.map((kb, index) => (
            <Card key={index} className="border-gray-200">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    Knowledge Base {index + 1}
                  </CardTitle>
                  {formData.knowledgeBases.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemoveVAPIKnowledgeBase(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* KB Name */}
                <div className="space-y-2">
                  <Label htmlFor={`kb-name-${index}`}>
                    Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id={`kb-name-${index}`}
                    placeholder="Enter knowledge base name"
                    value={kb.name}
                    onChange={(e) =>
                      updateKnowledgeBase(index, "name", e.target.value)
                    }
                    className={
                      validation.errors[`kb_name_${index}`]
                        ? "border-red-500"
                        : ""
                    }
                  />
                  {validation.errors[`kb_name_${index}`] && (
                    <p className="text-sm text-red-600">
                      {validation.errors[`kb_name_${index}`]}
                    </p>
                  )}
                </div>

                {/* KB Description */}
                <div className="space-y-2">
                  <Label htmlFor={`kb-description-${index}`}>Description</Label>
                  <Textarea
                    id={`kb-description-${index}`}
                    placeholder="Describe this knowledge base"
                    value={kb.description || ""}
                    onChange={(e) =>
                      updateKnowledgeBase(index, "description", e.target.value)
                    }
                    rows={2}
                  />
                </div>

                {/* Provider */}
                <div className="space-y-2">
                  <Label htmlFor={`kb-provider-${index}`}>Provider</Label>
                  <div className="flex items-center gap-2 p-2 bg-gray-50 border rounded-md">
                    <span className="text-sm text-gray-700">Google</span>
                  </div>
                  <p className="text-sm text-gray-600">
                    Using Google as the vector database provider
                  </p>
                </div>

                {/* Files for this KB */}
                <div className="space-y-2">
                  <Label>Files</Label>
                  {files.length === 0 ? (
                    <div className="text-center py-4 text-gray-500 border border-dashed rounded-lg">
                      <FileText className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm">No files uploaded yet</p>
                    </div>
                  ) : (
                    <div className="border rounded-lg p-3 max-h-40 overflow-y-auto">
                      <div className="space-y-2">
                        {files.map((file) => {
                          const isSelected = (
                            selectedKBFiles[index] || new Set()
                          ).has(file.id);
                          return (
                            <div
                              key={file.id}
                              className={`
                              flex items-center gap-3 p-2 border rounded cursor-pointer transition-colors
                              ${
                                isSelected
                                  ? "border-blue-500 bg-blue-50"
                                  : "border-gray-200 hover:border-gray-300"
                              }
                            `}
                              onClick={() => handleKBFileToggle(index, file.id)}
                            >
                              <input
                                type="checkbox"
                                checked={(
                                  selectedKBFiles[index] || new Set()
                                ).has(file.id)}
                                onChange={() =>
                                  handleKBFileToggle(index, file.id)
                                }
                                className="rounded"
                              />
                              {getFileIcon(file.mimetype)}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {file.originalName}
                                </p>
                                <p className="text-xs text-gray-600">
                                  {formatFileSize(file.size)}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <p className="text-sm text-gray-600">
                    Selected {(selectedKBFiles[index] || new Set()).size} file
                    {(selectedKBFiles[index] || new Set()).size === 1
                      ? ""
                      : "s"}{" "}
                    for this knowledge base
                  </p>
                  {validation.errors[`kb_files_${index}`] && (
                    <p className="text-sm text-red-600">
                      {validation.errors[`kb_files_${index}`]}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}

          <Button
            type="button"
            variant="outline"
            onClick={onAddVAPIKnowledgeBase}
            className="w-full"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Knowledge Base
          </Button>
        </CardContent>
      </Card>

      {/* Usage Notice */}
      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="pt-4">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5" />
            <div className="text-sm text-amber-800">
              <p className="font-medium">Multiple Knowledge Bases</p>
              <p>
                When using multiple knowledge bases, the AI will search across
                all of them when the query function is called. Each knowledge
                base can have different providers and file sets.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
