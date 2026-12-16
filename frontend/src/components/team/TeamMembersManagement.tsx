"use client";

import { useState } from "react";
import {
  useTeamMembers,
  useAddTeamMember,
  useUpdateTeamMember,
  useDeleteTeamMember,
} from "@/hooks/api/useTeamMembers";
import { useToastContext } from "@/providers/ToastProvider";
import { useAuth } from "@/contexts/AuthContext";
import { handleApiError } from "@/utils/errorHandler";
import { TeamMember, AccessLevel } from "@/types/teamMember";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Users,
  Plus,
  Loader2,
  MoreVertical,
  Trash2,
  Shield,
  Code,
  Mail,
  UserPlus,
  Lock,
} from "lucide-react";
import { VideoGuideButton } from "@/components/common/VideoGuideButton";

export function TeamMembersManagement() {
  const { data: teamData, isLoading } = useTeamMembers();
  const addMemberMutation = useAddTeamMember();
  const updateMemberMutation = useUpdateTeamMember();
  const deleteMemberMutation = useDeleteTeamMember();
  const { success, error: showError } = useToastContext();
  const { state } = useAuth();

  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    name: "",
    password: "",
    accessLevel: "developer" as AccessLevel,
  });

  const members = teamData?.data?.members || [];
  const canAddMore = teamData?.data?.canAddMore ?? true;
  const maxMembers = teamData?.data?.maxMembers || 3;
  const currentCount = teamData?.data?.count || 0;

  // Check if current user is a developer (team member with limited access)
  const isDeveloper = state.user?.isTeamMember && state.user?.accessLevel === "developer";
  const canManageTeam = !isDeveloper; // Only non-developers can manage team

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.email || !formData.name || !formData.password) {
      showError("All fields are required");
      return;
    }

    if (formData.password.length < 6) {
      showError("Password must be at least 6 characters");
      return;
    }

    try {
      await addMemberMutation.mutateAsync(formData);
      success("Team member added successfully");
      setAddDialogOpen(false);
      setFormData({
        email: "",
        name: "",
        password: "",
        accessLevel: "developer",
      });
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to add team member");
      showError(errorMessage);
    }
  };

  const handleUpdateAccessLevel = async (
    memberId: string,
    accessLevel: AccessLevel
  ) => {
    try {
      await updateMemberMutation.mutateAsync({
        memberId,
        data: { accessLevel },
      });
      success("Access level updated");
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to update access level");
      showError(errorMessage);
    }
  };

  const handleDeleteMember = async (member: TeamMember) => {
    if (
      !confirm(
        `Are you sure you want to remove ${member.name} from your team?`
      )
    ) {
      return;
    }

    try {
      await deleteMemberMutation.mutateAsync(member._id);
      success("Team member removed");
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to remove team member");
      showError(errorMessage);
    }
  };

  const getAccessLevelBadge = (accessLevel: AccessLevel) => {
    if (accessLevel === "admin") {
      return (
        <Badge className="bg-purple-100 text-purple-700 border-purple-200">
          <Shield className="h-3 w-3 mr-1" />
          Admin
        </Badge>
      );
    }
    return (
      <Badge className="bg-blue-100 text-blue-700 border-blue-200">
        <Code className="h-3 w-3 mr-1" />
        Developer
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  // If developer, show restricted view
  if (isDeveloper) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team Members
          </CardTitle>
          <CardDescription>
            View your team members. Contact an admin to manage team settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-3">
            <Lock className="h-5 w-5 text-amber-600" />
            <div>
              <p className="font-medium text-amber-800">Developer Access</p>
              <p className="text-sm text-amber-600">
                You don't have permission to manage team members. Please contact an admin.
              </p>
            </div>
          </div>
          
          {/* Show read-only member list */}
          {members.length > 0 && (
            <div className="mt-4 space-y-3">
              <p className="text-sm font-medium text-gray-700">Current Team ({currentCount}/{maxMembers})</p>
              {members.map((member) => (
                <div
                  key={member._id}
                  className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                >
                  <div className="w-8 h-8 bg-gradient-to-br from-primary-100 to-primary-200 rounded-full flex items-center justify-center">
                    <span className="text-primary-700 font-medium text-xs">
                      {member.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900 text-sm">{member.name}</p>
                    <p className="text-xs text-gray-500">{member.email}</p>
                  </div>
                  {getAccessLevelBadge(member.accessLevel)}
                </div>
              ))}
            </div>
          )}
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
              <Users className="h-5 w-5" />
              Team Members
            </CardTitle>
            <CardDescription>
              Invite team members to help manage your account. Max {maxMembers}{" "}
              members.
            </CardDescription>
            <div className="mt-2">
              <VideoGuideButton guideTitle="Adding Team Members" variant="outline" label="Team Guide" />
            </div>
          </div>
          <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <DialogTrigger asChild>
              <Button
                className="bg-primary-500 hover:bg-primary-600 text-on-primary"
                disabled={!canAddMore}
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Add Member
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Add Team Member</DialogTitle>
                <DialogDescription>
                  Invite a new team member to your account. They will receive
                  login credentials.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddMember} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="John Doe"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    placeholder="john@example.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    placeholder="Min 6 characters"
                    required
                  />
                </div>
                <div className="space-y-3">
                  <Label>Access Level</Label>
                  <div className="space-y-3">
                    <div
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                        formData.accessLevel === "admin"
                          ? "border-purple-300 bg-purple-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                      onClick={() =>
                        setFormData({ ...formData, accessLevel: "admin" })
                      }
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                          <Shield className="h-4 w-4 text-purple-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">Admin</p>
                          <p className="text-xs text-gray-500">
                            Full access to all features including billing
                          </p>
                        </div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border-2 ${
                          formData.accessLevel === "admin"
                            ? "border-purple-500 bg-purple-500"
                            : "border-gray-300"
                        }`}
                      >
                        {formData.accessLevel === "admin" && (
                          <div className="w-full h-full flex items-center justify-center">
                            <div className="w-1.5 h-1.5 bg-white rounded-full" />
                          </div>
                        )}
                      </div>
                    </div>
                    <div
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                        formData.accessLevel === "developer"
                          ? "border-blue-300 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                      onClick={() =>
                        setFormData({ ...formData, accessLevel: "developer" })
                      }
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                          <Code className="h-4 w-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">Developer</p>
                          <p className="text-xs text-gray-500">
                            No access to billing, plans, or subscription
                          </p>
                        </div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border-2 ${
                          formData.accessLevel === "developer"
                            ? "border-blue-500 bg-blue-500"
                            : "border-gray-300"
                        }`}
                      >
                        {formData.accessLevel === "developer" && (
                          <div className="w-full h-full flex items-center justify-center">
                            <div className="w-1.5 h-1.5 bg-white rounded-full" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-primary-500 hover:bg-primary-600 text-on-primary"
                    disabled={addMemberMutation.isPending}
                  >
                    {addMemberMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Adding...
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Member
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {/* Member count */}
        <div className="mb-4 p-3 bg-gray-50 rounded-lg flex items-center justify-between">
          <span className="text-sm text-gray-600">
            Team members: {currentCount} / {maxMembers}
          </span>
          <div className="flex gap-1">
            {Array.from({ length: maxMembers }).map((_, i) => (
              <div
                key={i}
                className={`w-3 h-3 rounded-full ${
                  i < currentCount ? "bg-primary-500" : "bg-gray-200"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Members list */}
        {members.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Users className="h-6 w-6 text-gray-400" />
            </div>
            <p className="text-gray-600 mb-1">No team members yet</p>
            <p className="text-sm text-gray-500">
              Add team members to help manage your account
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {members.map((member) => (
              <div
                key={member._id}
                className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg hover:border-gray-300 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-primary-100 to-primary-200 rounded-full flex items-center justify-center">
                    <span className="text-primary-700 font-medium text-sm">
                      {member.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-gray-900">{member.name}</p>
                      {getAccessLevelBadge(member.accessLevel)}
                    </div>
                    <p className="text-sm text-gray-500 flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {member.email}
                    </p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() =>
                        handleUpdateAccessLevel(
                          member._id,
                          member.accessLevel === "admin" ? "developer" : "admin"
                        )
                      }
                    >
                      <Shield className="h-4 w-4 mr-2" />
                      {member.accessLevel === "admin"
                        ? "Change to Developer"
                        : "Change to Admin"}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => handleDeleteMember(member)}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Remove Member
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

