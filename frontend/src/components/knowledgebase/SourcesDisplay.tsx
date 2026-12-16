"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FileText, Link, MessageSquare, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddSourceDropdown } from "./AddSourceDropdown";

interface Source {
  source_id: string;
  type: "document" | "text" | "url";
  filename?: string;
  file_url?: string;
  file_size?: number;
  title?: string;
  url?: string;
  content_url?: string;
  isPending?: boolean;
}

interface SourcesDisplayProps {
  sources: Source[];
  onDeleteSource?: (sourceId: string) => void;
  onAddWebPages?: () => void;
  onUploadFiles?: () => void;
  onAddText?: () => void;
  isLoading?: boolean;
}

export function SourcesDisplay({
  sources,
  onDeleteSource,
  onAddWebPages,
  onUploadFiles,
  onAddText,
  isLoading,
}: SourcesDisplayProps) {
  const getSourceIcon = (source: Source) => {
    switch (source.type) {
      case "document":
        return <FileText className="h-4 w-4 text-red-500" />;
      case "text":
        return <MessageSquare className="h-4 w-4 text-blue-500" />;
      case "url":
        return <Link className="h-4 w-4 text-green-500" />;
      default:
        return <FileText className="h-4 w-4 text-gray-500" />;
    }
  };

  const getSourceTitle = (source: Source) => {
    switch (source.type) {
      case "document":
        return source.filename || "Document";
      case "text":
        return source.title || "Text Content";
      case "url":
        return source.url || "URL";
      default:
        return "Unknown Source";
    }
  };

  const getSourceDetails = (source: Source) => {
    switch (source.type) {
      case "document":
        return source.file_size
          ? `${formatFileSize(source.file_size)}`
          : "Document";
      case "text":
        return "Text Content";
      case "url":
        return "Web Page";
      default:
        return "";
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handleDownload = (source: Source) => {
    if (source.file_url) {
      window.open(source.file_url, "_blank");
    }
  };

  if (sources.length === 0) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Sources
              </CardTitle>
              <CardDescription>
                Content sources in this knowledge base
              </CardDescription>
            </div>
            {(onAddWebPages || onUploadFiles || onAddText) && (
              <AddSourceDropdown
                onAddWebPages={onAddWebPages}
                onUploadFiles={onUploadFiles}
                onAddText={onAddText}
                disabled={isLoading}
              />
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">
            <FileText className="h-12 w-12 mx-auto mb-2 text-gray-400" />
            <p>No sources found</p>
            <p className="text-sm">
              Add content sources to populate this knowledge base
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Sources ({sources.length})
            </CardTitle>
            <CardDescription>
              Content sources in this knowledge base
            </CardDescription>
          </div>
          {(onAddWebPages || onUploadFiles || onAddText) && (
            <AddSourceDropdown
              onAddWebPages={onAddWebPages}
              onUploadFiles={onUploadFiles}
              onAddText={onAddText}
              disabled={isLoading}
            />
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {sources.map((source) => (
            <div
              key={source.source_id}
              className={`flex items-center gap-3 p-3 border rounded-lg ${
                source.isPending
                  ? "border-yellow-300 bg-yellow-50"
                  : "border-gray-200 bg-gray-50"
              }`}
            >
              {getSourceIcon(source)}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 truncate">
                  {getSourceTitle(source)}
                </p>
                <p className="text-sm text-gray-600">
                  {getSourceDetails(source)}
                  {source.isPending && (
                    <span className="ml-2 text-xs text-yellow-600 font-medium">
                      (Pending)
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {source.file_url && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownload(source)}
                    className="h-8 w-8 p-0"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                )}
                {onDeleteSource && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDeleteSource(source.source_id)}
                    disabled={isLoading}
                    className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    ×
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
