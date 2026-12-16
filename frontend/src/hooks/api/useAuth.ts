import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";
import { useAuth } from "@/contexts/AuthContext";
import {
  LoginCredentials,
  RegisterCredentials,
  AuthResponse,
} from "@/types/auth";

export const useLogin = () => {
  const { dispatch } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (credentials: LoginCredentials): Promise<AuthResponse> =>
      apiService.post(ENDPOINTS.AUTH.LOGIN, credentials),
    onSuccess: (data) => {
      if (data.success && data.token && data.user) {
        localStorage.setItem("authToken", data.token);

        dispatch({ type: "LOGIN_SUCCESS", payload: data.user });
        queryClient.invalidateQueries();
      }
    },
    onError: (error: any) => {
      console.error("Login failed:", error);

      // Handle domain-specific errors
      if (error.response?.status === 403) {
        const errorMessage = error.response?.data?.message || "Access denied";

        if (errorMessage.includes("platform domain")) {
          // User tried to login as client on platform domain
          console.warn("Client attempted to login on platform domain");
          // You can add specific handling here, like redirecting to agency domain
        }
      }
    },
  });
};

export const useRegister = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (credentials: RegisterCredentials): Promise<AuthResponse> =>
      apiService.post(ENDPOINTS.AUTH.REGISTER, credentials),
    onSuccess: (data) => {
      if (data.success) {
        queryClient.invalidateQueries();
      }
    },
    onError: (error) => {
      console.error("Registration failed:", error);
    },
  });
};

export const useLogout = () => {
  const { dispatch } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiService.post(ENDPOINTS.AUTH.LOGOUT),
    onSuccess: () => {
      localStorage.removeItem("authToken");
      dispatch({ type: "LOGOUT" });
      queryClient.clear();
    },
    onError: () => {
      // Even if logout fails on server, clear local state
      localStorage.removeItem("authToken");
      dispatch({ type: "LOGOUT" });
      queryClient.clear();
    },
  });
};

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  success: boolean;
  message: string;
  data: {
    userId: string;
  };
}

export interface ResendVerificationRequest {
  email: string;
}

export interface ResendVerificationResponse {
  success: boolean;
  message: string;
  data: {
    email: string;
  };
}

export interface VerifyEmailResponse {
  success: boolean;
  message: string;
  data: {
    email: string;
    emailVerified: boolean;
  };
}

export interface ForgotPasswordResponse {
  success: boolean;
  message: string;
  data: {
    email: string;
  };
}

export interface ResetPasswordResponse {
  success: boolean;
  message: string;
  data: {
    email: string;
  };
}

// Change password mutation
export function useChangePassword() {
  return useMutation<ChangePasswordResponse, Error, ChangePasswordRequest>({
    mutationFn: async (data) => {
      return await apiService.put(ENDPOINTS.AUTH.CHANGE_PASSWORD, data);
    },
  });
}

// Resend verification email mutation
export function useResendVerification() {
  return useMutation<
    ResendVerificationResponse,
    Error,
    ResendVerificationRequest
  >({
    mutationFn: async (data) => {
      return await apiService.post(ENDPOINTS.AUTH.RESEND_VERIFICATION, data);
    },
  });
}

// Forgot password mutation
export function useForgotPassword() {
  return useMutation<ForgotPasswordResponse, Error, { email: string }>({
    mutationFn: async (data) => {
      return await apiService.post(ENDPOINTS.AUTH.FORGOT_PASSWORD, data);
    },
  });
}

// Reset password mutation
export function useResetPassword() {
  return useMutation<
    ResetPasswordResponse,
    Error,
    { token: string; password: string }
  >({
    mutationFn: async ({ token, password }) => {
      return await apiService.post(ENDPOINTS.AUTH.RESET_PASSWORD(token), {
        password,
      });
    },
  });
}

// Verify email mutation
export function useVerifyEmail() {
  return useMutation<VerifyEmailResponse, Error, string>({
    mutationFn: async (token) => {
      return await apiService.get(ENDPOINTS.AUTH.VERIFY_EMAIL(token));
    },
  });
}

// Client forgot password mutation (for agency domains)
export function useClientForgotPassword() {
  return useMutation<ForgotPasswordResponse, Error, { email: string }>({
    mutationFn: async (data) => {
      return await apiService.post(ENDPOINTS.AGENCY.CLIENT_FORGOT_PASSWORD, data);
    },
  });
}

// Client reset password mutation (for agency domains)
export function useClientResetPassword() {
  return useMutation<ResetPasswordResponse, Error, { token: string; password: string }>({
    mutationFn: async (data) => {
      return await apiService.post(ENDPOINTS.AGENCY.CLIENT_RESET_PASSWORD(data.token), {
        password: data.password,
      });
    },
  });
}
