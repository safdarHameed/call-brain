export type AccessLevel = "admin" | "developer";

export interface TeamMember {
  _id: string;
  owner: string;
  ownerType: "agency" | "client";
  email: string;
  name: string;
  accessLevel: AccessLevel;
  isActive: boolean;
  lastLogin?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMembersResponse {
  success: boolean;
  message: string;
  data: {
    members: TeamMember[];
    count: number;
    maxMembers: number;
    canAddMore: boolean;
  };
}

export interface AddTeamMemberRequest {
  email: string;
  name: string;
  password: string;
  accessLevel: AccessLevel;
}

export interface UpdateTeamMemberRequest {
  name?: string;
  accessLevel?: AccessLevel;
  isActive?: boolean;
}

export interface TeamMemberLoginRequest {
  email: string;
  password: string;
  ownerEmail: string;
}

export interface TeamMemberLoginResponse {
  success: boolean;
  message: string;
  data: {
    token: string;
    member: {
      id: string;
      email: string;
      name: string;
      accessLevel: AccessLevel;
      ownerType: "agency" | "client";
    };
    owner: {
      id: string;
      email: string;
      role: string;
      branding?: {
        companyName?: string;
        logo?: string;
        primaryColor?: string;
      };
    };
  };
}

