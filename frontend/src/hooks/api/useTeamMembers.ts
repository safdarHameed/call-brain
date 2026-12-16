import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import {
  TeamMember,
  TeamMembersResponse,
  AddTeamMemberRequest,
  UpdateTeamMemberRequest,
} from "@/types/teamMember";

// Query keys
const QUERY_KEYS = {
  TEAM_MEMBERS: ["team-members"] as const,
};

// Get all team members
export function useTeamMembers() {
  return useQuery<TeamMembersResponse>({
    queryKey: QUERY_KEYS.TEAM_MEMBERS,
    queryFn: async () => {
      const response = await apiService.get<TeamMembersResponse>(
        ENDPOINTS.TEAM_MEMBERS.LIST
      );
      return response;
    },
  });
}

// Add a new team member
export function useAddTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: AddTeamMemberRequest): Promise<TeamMember> => {
      const response = await apiService.post<{
        success: boolean;
        data: TeamMember;
        message: string;
      }>(ENDPOINTS.TEAM_MEMBERS.ADD, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TEAM_MEMBERS });
    },
  });
}

// Update a team member
export function useUpdateTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      memberId,
      data,
    }: {
      memberId: string;
      data: UpdateTeamMemberRequest;
    }): Promise<TeamMember> => {
      const response = await apiService.patch<{
        success: boolean;
        data: TeamMember;
        message: string;
      }>(ENDPOINTS.TEAM_MEMBERS.UPDATE(memberId), data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TEAM_MEMBERS });
    },
  });
}

// Delete a team member
export function useDeleteTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memberId: string): Promise<void> => {
      await apiService.delete(ENDPOINTS.TEAM_MEMBERS.DELETE(memberId));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TEAM_MEMBERS });
    },
  });
}

// Change team member password
export function useChangeTeamMemberPassword() {
  return useMutation({
    mutationFn: async ({
      memberId,
      newPassword,
    }: {
      memberId: string;
      newPassword: string;
    }): Promise<void> => {
      await apiService.patch(ENDPOINTS.TEAM_MEMBERS.CHANGE_PASSWORD(memberId), {
        newPassword,
      });
    },
  });
}

