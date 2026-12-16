import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  Agent,
  AgentListResponse,
  AgentResponse,
  CreateAgentRequest,
  UpdateAgentRequest,
  AgentKnowledgeBasesResponse,
  AgencyInfoResponse,
} from "@/types/agents";

// Get agency info to check if client can use AI
export const useAgencyInfo = () => {
  return useQuery({
    queryKey: ["agency-info"],
    queryFn: (): Promise<AgencyInfoResponse> =>
      apiService.get(ENDPOINTS.CLIENT.AGENCY_INFO),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

// List all agents
export const useAgents = () => {
  return useQuery({
    queryKey: ["agents"],
    queryFn: (): Promise<AgentListResponse> =>
      apiService.get(ENDPOINTS.AGENTS.LIST),
    staleTime: 30 * 1000, // 30 seconds
  });
};

// Get single agent
export const useAgent = (agentId: string) => {
  return useQuery({
    queryKey: ["agents", agentId],
    queryFn: (): Promise<AgentResponse> =>
      apiService.get(ENDPOINTS.AGENTS.GET(agentId)),
    enabled: !!agentId,
    staleTime: 30 * 1000,
  });
};

// Create agent
export const useCreateAgent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateAgentRequest): Promise<AgentResponse> =>
      apiService.post(ENDPOINTS.AGENTS.CREATE, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
    },
    onError: (error) => {
      console.error("Create agent failed:", error);
    },
  });
};

// Update agent
export const useUpdateAgent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      agentId,
      data,
    }: {
      agentId: string;
      data: UpdateAgentRequest;
    }): Promise<AgentResponse> =>
      apiService.patch(ENDPOINTS.AGENTS.UPDATE(agentId), data),
    onSuccess: (_, { agentId }) => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      queryClient.invalidateQueries({ queryKey: ["agents", agentId] });
    },
    onError: (error) => {
      console.error("Update agent failed:", error);
    },
  });
};

// Delete agent
export const useDeleteAgent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      agentId: string
    ): Promise<{ success: boolean; message: string }> =>
      apiService.delete(ENDPOINTS.AGENTS.DELETE(agentId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
    },
    onError: (error) => {
      console.error("Delete agent failed:", error);
    },
  });
};

// Get agent's knowledge bases
export const useAgentKnowledgeBases = (agentId: string) => {
  return useQuery({
    queryKey: ["agents", agentId, "knowledge-bases"],
    queryFn: (): Promise<AgentKnowledgeBasesResponse> =>
      apiService.get(ENDPOINTS.AGENTS.KNOWLEDGE_BASES(agentId)),
    enabled: !!agentId,
    staleTime: 30 * 1000,
  });
};

// Assign knowledge base to agent
export const useAssignKnowledgeBase = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      agentId,
      knowledgeBaseId,
    }: {
      agentId: string;
      knowledgeBaseId: string;
    }): Promise<{ success: boolean; message: string }> =>
      apiService.post(ENDPOINTS.AGENTS.ASSIGN_KB(agentId, knowledgeBaseId)),
    onSuccess: (_, { agentId }) => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      queryClient.invalidateQueries({ queryKey: ["agents", agentId] });
      queryClient.invalidateQueries({
        queryKey: ["agents", agentId, "knowledge-bases"],
      });
    },
    onError: (error) => {
      console.error("Assign knowledge base failed:", error);
    },
  });
};

// Unassign knowledge base from agent
export const useUnassignKnowledgeBase = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      agentId,
      knowledgeBaseId,
    }: {
      agentId: string;
      knowledgeBaseId: string;
    }): Promise<{ success: boolean; message: string }> =>
      apiService.delete(ENDPOINTS.AGENTS.UNASSIGN_KB(agentId, knowledgeBaseId)),
    onSuccess: (_, { agentId }) => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      queryClient.invalidateQueries({ queryKey: ["agents", agentId] });
      queryClient.invalidateQueries({
        queryKey: ["agents", agentId, "knowledge-bases"],
      });
    },
    onError: (error) => {
      console.error("Unassign knowledge base failed:", error);
    },
  });
};
