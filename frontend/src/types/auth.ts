export type UserRole = 'admin' | 'agency' | 'client';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  agencyId?: string | null;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  // Team member fields
  isTeamMember?: boolean;
  accessLevel?: 'admin' | 'developer';
  name?: string;
  ownerId?: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  role: 'agency' | 'client';
  firstName?: string;
  lastName?: string;
  companyName?: string;
  country?: string;
  voiceAIStage?: string;
  phoneNumber?: string;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  user?: User;
  message?: string;
  error?: {
    code: string;
    message: string;
  };
}

export interface AuthMeResponse {
  success: boolean;
  message: string;
  user: User;
  tokenInfo: {
    isValid: boolean;
    expiresIn: string;
  };
}

export type AuthAction =
  | { type: 'LOGIN_SUCCESS'; payload: User }
  | { type: 'LOGOUT' }
  | { type: 'SET_LOADING'; payload: boolean };