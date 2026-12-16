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
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Bot,
  Search,
  Settings,
  Trash2,
  Play,
  Pause,
  MoreVertical,
  Edit,
  Copy,
  Loader2,
  Database,
  Zap,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAgents, useDeleteAgent } from "@/hooks/api/useAgents";
import { useToastContext } from "@/providers/ToastProvider";
import { Agent } from "@/types/agents";
import { formatDistanceToNow } from "date-fns";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import { AssignResourcesDialog } from "./AssignResourcesDialog";

// Helper function to get colorful style for labels
const getLabelColor = (label: string) => {
  // Color options for labels
  const colorOptions = [
    "bg-blue-100 text-blue-700 border-blue-300",
    "bg-purple-100 text-purple-700 border-purple-300",
    "bg-pink-100 text-pink-700 border-pink-300",
    "bg-green-100 text-green-700 border-green-300",
    "bg-yellow-100 text-yellow-700 border-yellow-300",
    "bg-indigo-100 text-indigo-700 border-indigo-300",
    "bg-teal-100 text-teal-700 border-teal-300",
    "bg-orange-100 text-orange-700 border-orange-300",
  ];

  // Use label hash for consistent color per label
  const hash = label
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colorOptions[hash % colorOptions.length];
};

interface AgentsListProps {
  searchQuery: string;
  onEditAgent: (agent: Agent) => void;
  onCreateAgent: () => void;
}

export function AgentsList({
  searchQuery,
  onEditAgent,
  onCreateAgent,
}: AgentsListProps) {
  const { data: agentsData, isLoading, error } = useAgents();
  const deleteAgentMutation = useDeleteAgent();
  const { success, error: showError } = useToastContext();
  const [deletingAgentId, setDeletingAgentId] = useState<string | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);

  const agents = agentsData?.data?.agents || [];
  const selectedProvider = agentsData?.data?.selectedProvider;

  // Filter agents based on search query
  const filteredAgents = agents.filter(
    (agent) =>
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.model.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDeleteAgent = async (agentId: string, agentName: string) => {
    if (
      window.confirm(
        `Are you sure you want to delete "${agentName}"? This action cannot be undone.`
      )
    ) {
      try {
        setDeletingAgentId(agentId);
        await deleteAgentMutation.mutateAsync(agentId);
        success(`Agent "${agentName}" deleted successfully`);
      } catch (err: any) {
        const errorMessage = handleApiError(err, getErrorMessage("delete"));
        showError(errorMessage);
      } finally {
        setDeletingAgentId(null);
      }
    }
  };

  const handleDuplicateAgent = (agent: Agent) => {
    // Create a copy of the agent with a new name
    const { id, createdAt, updatedAt, ...agentData } = agent;
    const duplicatedAgent = {
      ...agentData,
      name: `${agent.name} (Copy)`,
    };
    // Pass the duplicated data to create a new agent
    onEditAgent(duplicatedAgent as any);
  };

  const handleAssignResources = (agent: Agent) => {
    setSelectedAgent(agent);
    setAssignDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600">Loading agents...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="text-red-500 mb-2">Failed to load agents</div>
          <p className="text-gray-600 text-sm">
            Please try refreshing the page
          </p>
        </CardContent>
      </Card>
    );
  }

  if (filteredAgents.length === 0) {
    if (searchQuery) {
      return (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Search className="w-12 h-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No agents found
            </h3>
            <p className="text-gray-600 text-center mb-4">
              No agents match your search for "{searchQuery}"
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
            <Bot className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No voice agents yet
          </h3>
          <p className="text-gray-600 text-center mb-6 max-w-md">
            Get started by creating your first voice agent. You can configure it
            to handle customer inquiries, support tickets, or any other
            conversational tasks.
          </p>
          <Button onClick={onCreateAgent}>
            <Bot className="h-4 w-4 mr-2" />
            Create Your First Agent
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

      {/* Agents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredAgents.map((agent) => (
          <Card key={agent.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-purple-600" />
                  <div className="flex-1">
                    <CardTitle className="text-base">{agent.name}</CardTitle>
                    {/* Labels - shown directly below agent name */}
                    {agent.labels && agent.labels.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5 mb-1.5">
                        {agent.labels.map((label) => (
                          <Badge
                            key={label}
                            variant="outline"
                            className={`text-xs px-1.5 py-0.5 ${getLabelColor(
                              label
                            )}`}
                          >
                            {label}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <CardDescription className="text-xs">
                      {agent.modelProvider || "openai"}/{agent.model} •{" "}
                      {agent.language}
                    </CardDescription>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      disabled={deletingAgentId === agent.id}
                    >
                      {deletingAgentId === agent.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <MoreVertical className="h-4 w-4" />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEditAgent(agent)}>
                      <Edit className="h-4 w-4 mr-2" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleDuplicateAgent(agent)}
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleAssignResources(agent)}
                    >
                      <Database className="h-4 w-4 mr-2" />
                      Assign Resources
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => handleDeleteAgent(agent.id, agent.name)}
                      className="text-red-600"
                      disabled={deletingAgentId === agent.id}
                    >
                      {deletingAgentId === agent.id ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4 mr-2" />
                      )}
                      {deletingAgentId === agent.id ? "Deleting..." : "Delete"}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-3">
                {/* Status */}
                <div className="flex items-center justify-between">
                  <Badge
                    variant={agent.isActive ? "default" : "secondary"}
                    className={
                      agent.isActive ? "bg-green-100 text-green-800" : ""
                    }
                  >
                    {agent.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <span className="text-xs text-gray-500">
                    {formatDistanceToNow(new Date(agent.updatedAt), {
                      addSuffix: true,
                    })}
                  </span>
                </div>

                {/* First Message Preview */}
                <div>
                  <p className="text-xs text-gray-500 mb-1">First Message:</p>
                  <p className="text-sm text-gray-700 line-clamp-2">
                    {agent.firstMessage}
                  </p>
                </div>

                {/* Configuration Summary */}
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span>Temp: {agent.temperature}</span>
                  {selectedProvider !== "retell" && (
                    <span>Max: {agent.maxTokens}</span>
                  )}
                  {agent.knowledgeBaseIds.length > 0 && (
                    <span>{agent.knowledgeBaseIds.length} KB</span>
                  )}
                  {agent.toolIds && agent.toolIds.length > 0 && (
                    <span className="flex items-center gap-1">
                      <Zap className="h-3 w-3" />
                      {agent.toolIds.length} function
                      {agent.toolIds.length !== 1 ? "s" : ""}
                    </span>
                  )}
                  {agent.knowledgeBaseIds &&
                    agent.knowledgeBaseIds.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Database className="h-3 w-3" />
                        {agent.knowledgeBaseIds.length} KB
                        {agent.knowledgeBaseIds.length !== 1 ? "s" : ""}
                      </span>
                    )}
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => onEditAgent(agent)}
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

      {/* Assign Resources Dialog */}
      {selectedAgent && (
        <AssignResourcesDialog
          open={assignDialogOpen}
          onOpenChange={setAssignDialogOpen}
          agent={selectedAgent}
        />
      )}
    </div>
  );
}
