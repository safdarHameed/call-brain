export interface Agency {
  id: string;
  email: string;
  username: string;
  isActive: boolean;
  stripeConnected: boolean;
  clientCount: number;
  createdAt: string;
}

export interface Client {
  id: string;
  email: string;
  username: string;
  isActive: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  email: string;
  username: string;
  role: "admin" | "agency" | "client";
  isActive: boolean;
  emailVerified?: boolean;
  createdAt: string;
  updatedAt?: string;
  agency?: Agency | null;
  stripeAccountId?: string;
  clientCount?: number;
}

export interface UserStats {
  total: number;
  active: number;
  inactive: number;
  byRole: {
    admin: number;
    agency: number;
    client: number;
  };
  recentRegistrations: number;
}

export interface GetAllAgenciesResponse {
  success: boolean;
  data: {
    message: string;
    data: {
      agencies: Agency[];
      total: number;
    };
  };
  message: string;
}

export interface GetAgencyClientsResponse {
  success: boolean;
  message: string;
  data: {
    agency: Agency;
    clients: Client[];
    total: number;
  };
}

export interface GetAllUsersResponse {
  success: boolean;
  data: {
    message: string;
    data: {
      users: User[];
      total: number;
      filter: string;
    };
  };
  message: string;
}

export interface GetUserDetailsResponse {
  success: boolean;
  message: string;
  data: {
    user: User;
  };
}

export interface CreateUserResponse {
  success: boolean;
  message: string;
  data: {
    user: User;
  };
}

export interface UpdateUserResponse {
  success: boolean;
  message: string;
  data: {
    user: User;
  };
}

export interface UpdateUserStatusResponse {
  success: boolean;
  message: string;
  data: {
    user: User;
  };
}

export interface ResetUserPasswordResponse {
  success: boolean;
  message: string;
  data: {
    user: User;
  };
}

export interface DeleteUserResponse {
  success: boolean;
  message: string;
  data: {
    user: User;
  };
}

export interface GetUserStatsResponse {
  success: boolean;
  data: {
    message: string;
    data: UserStats;
  };
  message: string;
}

export interface BulkUsersResponse {
  success: boolean;
  message: string;
  data: {
    modifiedCount: number;
    userIds: string[];
  };
}
