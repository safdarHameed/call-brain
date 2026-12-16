import axios, { AxiosInstance, AxiosRequestConfig } from "axios";
import { API_CONFIG } from "@/constants/config";

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_CONFIG.BASE_URL,
      timeout: API_CONFIG.TIMEOUT,
      headers: {
        "Content-Type": "application/json",
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor for auth and domain detection
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem("authToken");
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // Add frontend domain header for domain detection
        if (typeof window !== "undefined") {
          config.headers["X-Frontend-Domain"] = window.location.hostname;
        }

        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          const errorData = error.response?.data;
          const message = errorData?.message || "";

          // Check if it's a JWT authentication error
          if (this.isJwtAuthError(message)) {
            // Only logout for JWT auth errors
            localStorage.removeItem("authToken");
            window.location.href = "/login";
          } else {
            // For other 401 errors (GHL, third-party APIs), just log and let component handle
            console.error("Non-auth 401 error:", errorData);
            // Don't logout, just reject the promise
          }
        }
        return Promise.reject(error);
      }
    );
  }

  // Helper method to identify JWT auth errors
  private isJwtAuthError(message: string): boolean {
    const jwtAuthMessages = [
      "Invalid or expired token",
      "No token provided",
      "User not found or inactive",
      "Token expired",
    ];

    return jwtAuthMessages.some((authMsg) => message.includes(authMsg));
  }

  public get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.api.get(url, config).then((response) => response.data);
  }

  public post<T>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.api.post(url, data, config).then((response) => response.data);
  }

  public put<T>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.api.put(url, data, config).then((response) => response.data);
  }

  public patch<T>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.api.patch(url, data, config).then((response) => response.data);
  }

  public delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.api.delete(url, config).then((response) => response.data);
  }
}

export const apiService = new ApiService();
