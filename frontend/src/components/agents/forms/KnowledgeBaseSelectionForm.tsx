import { useState, useRef, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CreateAgentRequest } from "@/types/agents";
import { KnowledgeBase } from "@/types/knowledgebase";
import { useKnowledgeBases } from "@/hooks/api/useKnowledgeBases";
import {
  Database,
  Search,
  Info,
  ExternalLink,
  X,
  Check,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PROVIDER_DISPLAY_NAMES } from "@/constants/providers";

interface KnowledgeBaseSelectionFormProps {
  formData: CreateAgentRequest;
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
}

export function KnowledgeBaseSelectionForm({
  formData,
  onFieldChange,
}: KnowledgeBaseSelectionFormProps) {
  const { data: kbData, isLoading } = useKnowledgeBases();
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  const availableKBs = kbData?.data?.knowledgeBases || [];
  const selectedKBIds = formData.knowledgeBaseIds || [];

  // Filter knowledge bases based on search query
  const filteredKBs = availableKBs.filter(
    (kb) =>
      kb.name.toLowerCase().includes(searchValue.toLowerCase()) ||
      (kb.description &&
        kb.description.toLowerCase().includes(searchValue.toLowerCase()))
  );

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

  const handleKBToggle = (kbId: string) => {
    const currentIds = formData.knowledgeBaseIds || [];
    const isSelected = currentIds.includes(kbId);
    const newIds = isSelected
      ? currentIds.filter((id) => id !== kbId)
      : [...currentIds, kbId];
    onFieldChange("knowledgeBaseIds", newIds);
  };

  const handleSelectAll = () => {
    const currentIds = formData.knowledgeBaseIds || [];
    const allKBIds = filteredKBs.map((kb) => kb.id);
    const newIds = [...new Set([...currentIds, ...allKBIds])]; // Remove duplicates
    onFieldChange("knowledgeBaseIds", newIds);
  };

  const handleDeselectAll = () => {
    onFieldChange("knowledgeBaseIds", []);
  };

  const getSelectedKBs = () => {
    return availableKBs.filter((kb) =>
      formData.knowledgeBaseIds?.includes(kb.id)
    );
  };

  const removeKB = (kbId: string) => {
    const currentIds = formData.knowledgeBaseIds || [];
    const newIds = currentIds.filter((id) => id !== kbId);
    onFieldChange("knowledgeBaseIds", newIds);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          <span className="ml-2 text-gray-600">Loading knowledge bases...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Knowledge Base Selection Dropdown */}
      <div className="space-y-4">
        <div>
          <Label className="text-sm font-medium">Select Knowledge Bases</Label>
          <p className="text-xs text-gray-500 mt-1">
            Choose knowledge bases that your agent can query during
            conversations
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
                {selectedKBIds.length === 0
                  ? "Search and select knowledge bases..."
                  : `${selectedKBIds.length} knowledge base${
                      selectedKBIds.length !== 1 ? "s" : ""
                    } selected`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">
                {availableKBs.length} available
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
            <div className="absolute top-full left-0 right-0 z-50 mt-2 bg-white border border-gray-200 rounded-md shadow-lg max-h-80 overflow-hidden">
              {/* Search Input */}
              <div className="p-3 border-b">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search knowledge bases..."
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Controls */}
              {filteredKBs.length > 0 && (
                <div className="p-2 border-b bg-gray-50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">
                      {filteredKBs.length} knowledge base
                      {filteredKBs.length !== 1 ? "s" : ""} found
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
                      {selectedKBIds.length > 0 && (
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

              {/* Knowledge Bases List */}
              <div className="max-h-64 overflow-y-auto">
                {filteredKBs.length === 0 ? (
                  <div className="text-center py-6">
                    <Search className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm text-gray-500">
                      No knowledge bases found
                    </p>
                    <p className="text-xs text-gray-400">
                      Try adjusting your search terms
                    </p>
                  </div>
                ) : (
                  <div className="p-1">
                    {filteredKBs.map((kb) => {
                      const isSelected = selectedKBIds.includes(kb.id);
                      return (
                        <div
                          key={kb.id}
                          onClick={() => handleKBToggle(kb.id)}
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
                                {kb.name}
                              </span>
                              <Badge variant="outline" className="text-xs">
                                {
                                  PROVIDER_DISPLAY_NAMES[
                                    kb.provider as keyof typeof PROVIDER_DISPLAY_NAMES
                                  ]
                                }
                              </Badge>
                            </div>
                            {kb.description && (
                              <p className="text-xs text-gray-600 line-clamp-2">
                                {kb.description}
                              </p>
                            )}
                            <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                              <div className="flex items-center gap-1">
                                <Info className="h-3 w-3" />
                                <span>{kb.fileIds?.length || 0} files</span>
                              </div>
                              {kb.linkedToAgents && (
                                <div className="flex items-center gap-1">
                                  <Database className="h-3 w-3" />
                                  <span>
                                    Used by {kb.linkedToAgents.length} agent
                                    {kb.linkedToAgents.length !== 1 ? "s" : ""}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selected Knowledge Bases Display */}
      {selectedKBIds.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">
              Selected Knowledge Bases ({selectedKBIds.length})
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
            {getSelectedKBs().map((kb) => (
              <Badge
                key={kb.id}
                variant="secondary"
                className="bg-primary-100 text-primary-800 border-primary-200 hover:bg-primary-200 transition-colors flex items-center gap-1 max-w-xs"
              >
                <Database className="h-3 w-3" />
                <span className="truncate">{kb.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeKB(kb.id);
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
      {availableKBs.length === 0 && (
        <Card>
          <CardContent className="text-center py-8">
            <Database className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No Knowledge Bases Available
            </h3>
            <p className="text-gray-500 mb-4">
              Create knowledge bases first to assign them to your agent
            </p>
            <Button variant="outline" asChild>
              <a href="/client/knowledgebase" className="flex items-center space-x-2">
                <ExternalLink className="h-4 w-4" />
                <span>Go to Knowledge Bases</span>
              </a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Help Text */}
      <div className="text-xs text-gray-500 space-y-1">
        <p>
          <strong>Tip:</strong> Knowledge bases allow your agent to access and
          search through document collections, files, and information sources
          during conversations.
        </p>
        <p>
          Selected knowledge bases will be available for your agent to query
          when it needs information to answer questions or complete tasks.
        </p>
      </div>
    </div>
  );
}
