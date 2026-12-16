"use client";
import { createContext, useContext, useReducer, useEffect } from "react";
import { User, AuthState, AuthAction, AuthMeResponse } from "@/types/auth";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

const AuthContext = createContext<{
  state: AuthState;
  dispatch: React.Dispatch<AuthAction>;
} | null>(null);

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case "LOGIN_SUCCESS":
      return {
        ...state,
        user: action.payload,
        isAuthenticated: true,
        loading: false,
      };
    case "LOGOUT":
      return {
        ...state,
        user: null,
        isAuthenticated: false,
        loading: false,
      };
    case "SET_LOADING":
      return {
        ...state,
        loading: action.payload,
      };
    default:
      return state;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, {
    user: null,
    isAuthenticated: false,
    loading: true,
  });

  useEffect(() => {
    // Check for existing auth on mount
    const checkAuth = async () => {
      const token = localStorage.getItem("authToken");
      if (token) {
        try {
          // Validate token and get user data from backend
          const response: AuthMeResponse = await apiService.get(
            ENDPOINTS.AUTH.ME
          );

          if (response.success && response.user) {
            dispatch({ type: "LOGIN_SUCCESS", payload: response.user });
          } else {
            // Invalid response, clear token
            localStorage.removeItem("authToken");
            dispatch({ type: "LOGOUT" });
          }
        } catch (error) {
          // Token is invalid or expired, clear it
          localStorage.removeItem("authToken");
          dispatch({ type: "LOGOUT" });
        }
      } else {
        // No token found
        dispatch({ type: "LOGOUT" });
      }

      dispatch({ type: "SET_LOADING", payload: false });
    };

    // Delay to prevent hydration mismatch
    const timer = setTimeout(checkAuth, 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AuthContext.Provider value={{ state, dispatch }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};
