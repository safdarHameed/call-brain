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
import { Badge } from "@/components/ui/badge";
import { KnowledgeBaseFormData, ContentSource } from "@/types/knowledgebase";
import { useFiles } from "@/hooks/api/useFiles";
import {
  FileText,
  Plus,
  Trash2,
  Link,
  MessageSquare,
  AlertCircle,
} from "lucide-react";

interface ContentSourcesFormProps {
  formData: KnowledgeBaseFormData;
  selectedProvider: "retell" | "vapi";
  contentSources: ContentSource[];
  onFieldChange: (field: keyof KnowledgeBaseFormData, value: any) => void;
  onUpdateSelectedFiles: (fileIds: string[]) => void;
  onAddTextContent: () => void;
  onRemoveTextContent: (index: number) => void;
  onUpdateTextContent: (
    index: number,
    field: "title" | "text",
    value: string
  ) => void;
  onAddUrl: () => void;
  onRemoveUrl: (index: number) => void;
  onUpdateUrl: (index: number, value: string) => void;
  validation: {
    errors: Record<string, string>;
    isValid: boolean;
  };
}

export function ContentSourcesForm({
  formData,
  selectedProvider,
  contentSources,
  onFieldChange,
  onUpdateSelectedFiles,
  onAddTextContent,
  onRemoveTextContent,
  onUpdateTextContent,
  onAddUrl,
  onRemoveUrl,
  onUpdateUrl,
  validation,
}: ContentSourcesFormProps) {
  const { data: filesData } = useFiles();
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(
    new Set(formData.fileIds)
  );

  useEffect(() => {
    setSelectedFileIds(new Set(formData.fileIds));
  }, [formData.fileIds]);

  const files = filesData?.data?.files || [];

  const handleFileToggle = (fileId: string) => {
    const newSelected = new Set(selectedFileIds);
    if (newSelected.has(fileId)) {
      newSelected.delete(fileId);
    } else {
      newSelected.add(fileId);
    }
    setSelectedFileIds(newSelected);
    onUpdateSelectedFiles(Array.from(newSelected));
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
      {/* Files Section - Only for Voice AI (AI Platform files are handled in individual KBs) */}
      {selectedProvider === "retell" &&
        contentSources.find((cs) => cs.type === "files")?.supported && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Files
              </CardTitle>
              <CardDescription>
                Select uploaded files to include in this knowledge base
              </CardDescription>
            </CardHeader>
            <CardContent>
              {files.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <FileText className="h-12 w-12 mx-auto mb-2 text-gray-400" />
                  <p>No files uploaded yet</p>
                  <p className="text-sm">
                    Upload files first to add them to knowledge bases
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 max-h-60 overflow-y-auto">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className={`
                      flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors
                      ${
                        selectedFileIds.has(file.id)
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      }
                    `}
                      onClick={() => handleFileToggle(file.id)}
                    >
                      <input
                        type="checkbox"
                        checked={selectedFileIds.has(file.id)}
                        onChange={() => handleFileToggle(file.id)}
                        className="rounded"
                      />
                      {getFileIcon(file.mimetype)}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {file.originalName}
                        </p>
                        <p className="text-sm text-gray-600">
                          {formatFileSize(file.size)} •{" "}
                          {file.mimetype.split("/")[1]?.toUpperCase()}
                        </p>
                      </div>
                      {file.isProcessed ? (
                        <Badge variant="default" className="text-xs">
                          Processed
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs">
                          Processing
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <p className="text-sm text-gray-600 mt-2">
                Selected {selectedFileIds.size} file
                {selectedFileIds.size === 1 ? "" : "s"}
              </p>
            </CardContent>
          </Card>
        )}

      {/* AI Platform File Notice */}
      {selectedProvider === "vapi" && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="pt-4">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5" />
              <div className="text-sm text-blue-800">
                <p className="font-medium mb-1">
                  AI Platform File Configuration
                </p>
                <p className="mb-2">
                  For this AI platform, files are configured within each
                  individual knowledge base in the{" "}
                  <strong>AI Configuration</strong> section. Each knowledge base
                  can have its own set of files.
                </p>
                <p className="text-xs text-blue-700">
                  💡 <strong>Next step:</strong> Configure your knowledge bases
                  and their files in the AI Configuration tab.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Text Content Section - Voice AI only */}
      {contentSources.find((cs) => cs.type === "texts")?.supported && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Text Content
            </CardTitle>
            <CardDescription>
              Add text content directly to the knowledge base
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {formData.texts.map((textItem, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor={`text-title-${index}`}>
                    Text Content {index + 1}
                  </Label>
                  {formData.texts.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemoveTextContent(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <Input
                  id={`text-title-${index}`}
                  placeholder="Enter title (1-100 characters)"
                  value={textItem.title}
                  onChange={(e) =>
                    onUpdateTextContent(index, "title", e.target.value)
                  }
                  className={
                    validation.errors[`text_title_${index}`]
                      ? "border-red-500"
                      : ""
                  }
                />
                {validation.errors[`text_title_${index}`] && (
                  <p className="text-sm text-red-600">
                    {validation.errors[`text_title_${index}`]}
                  </p>
                )}
                <Textarea
                  id={`text-content-${index}`}
                  placeholder="Enter text content (10-10,000 characters)"
                  value={textItem.text}
                  onChange={(e) =>
                    onUpdateTextContent(index, "text", e.target.value)
                  }
                  rows={4}
                  className={
                    validation.errors[`text_content_${index}`]
                      ? "border-red-500"
                      : ""
                  }
                />
                {validation.errors[`text_content_${index}`] && (
                  <p className="text-sm text-red-600">
                    {validation.errors[`text_content_${index}`]}
                  </p>
                )}
                <p className="text-sm text-gray-600">
                  {textItem.text.length}/10,000 characters
                </p>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={onAddTextContent}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Text Content
            </Button>
          </CardContent>
        </Card>
      )}

      {/* URLs Section - Voice AI only */}
      {contentSources.find((cs) => cs.type === "urls")?.supported && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link className="h-5 w-5" />
              URLs
            </CardTitle>
            <CardDescription>
              Add website URLs to crawl and index content
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {formData.urls.map((url, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor={`url-${index}`}>URL {index + 1}</Label>
                  {formData.urls.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemoveUrl(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <Input
                  id={`url-${index}`}
                  type="url"
                  placeholder="https://example.com/docs"
                  value={url}
                  onChange={(e) => onUpdateUrl(index, e.target.value)}
                  className={
                    validation.errors[`url_${index}`] ? "border-red-500" : ""
                  }
                />
                {validation.errors[`url_${index}`] && (
                  <p className="text-sm text-red-600">
                    {validation.errors[`url_${index}`]}
                  </p>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={onAddUrl}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add URL
            </Button>
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5" />
                <div className="text-sm text-blue-800">
                  <p className="font-medium">URL Crawling</p>
                  <p>
                    URLs will be crawled and their content indexed. Ensure URLs
                    are publicly accessible.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
