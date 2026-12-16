"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import { useToastContext } from "@/providers/ToastProvider";
import { ROUTES } from "@/constants/config";
import { Eye, EyeOff, Lock, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { apiService } from "@/services/api/base";
import { ENDPOINTS } from "@/services/api/endpoints";

export default function AcceptInvitationPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptSuccess, setAcceptSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [clientEmail, setClientEmail] = useState<string | null>(null);
  const [tokenValid, setTokenValid] = useState(false);

  const router = useRouter();
  const params = useParams();
  const { success, error } = useToastContext();
  const { companyName, logo } = useWhitelabelSettings();

  const token = params.token as string;

  // Verify token on mount
  useEffect(() => {
    if (!token) {
      error("Invalid invitation link");
      setIsLoading(false);
      return;
    }

    const verifyToken = async () => {
      try {
        setIsVerifying(true);
        const response = await apiService.get(
          ENDPOINTS.AGENCY.VERIFY_INVITATION(token)
        );
        if (response.success && response.data) {
          setClientEmail(response.data.email);
          setTokenValid(true);
        }
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.error?.message ||
          err.response?.data?.message ||
          "Invalid or expired invitation token";
        error(errorMessage);
        setTokenValid(false);
      } finally {
        setIsLoading(false);
        setIsVerifying(false);
      }
    };

    verifyToken();
  }, [token, error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      error("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      error("Password must be at least 8 characters long");
      return;
    }

    try {
      setIsVerifying(true);
      const response = await apiService.post(
        ENDPOINTS.AGENCY.ACCEPT_INVITATION(token),
        { password }
      );

      if (response.success) {
        setAcceptSuccess(true);
        success(
          "Password set successfully! You can now log in with your new password."
        );
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "Failed to accept invitation";
      error(errorMessage);
    } finally {
      setIsVerifying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-8 text-center">
          <Loader2 className="w-12 h-12 text-primary-500 animate-spin mx-auto" />
          <p className="text-gray-600">Verifying invitation...</p>
        </div>
      </div>
    );
  }

  if (!tokenValid) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <div className="flex justify-center mb-6">
              <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center">
                <XCircle className="w-7 h-7 text-red-600" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Invalid Invitation
            </h1>
            <p className="text-gray-600 mb-6">
              This invitation link is invalid or has expired. Please contact
              your agency for a new invitation.
            </p>
            <Button
              onClick={() => router.push(ROUTES.LOGIN)}
              className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white rounded-full"
            >
              Go to Login
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="text-center">
          <div className="flex justify-center mb-6">
            {logo ? (
              <img src={logo} alt="Logo" className="h-14 object-contain" />
            ) : (
              <div className="w-14 h-14 bg-primary-500 rounded-full flex items-center justify-center">
                <Lock className="w-7 h-7 text-white" />
              </div>
            )}
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {acceptSuccess ? "Welcome!" : "Accept Invitation"}
          </h1>
          <p className="text-gray-600">
            {acceptSuccess
              ? "Your account has been set up successfully."
              : clientEmail
              ? `Set a password for ${clientEmail}`
              : "Set a password for your account"}
          </p>
        </div>

        <div className="space-y-6">
          {acceptSuccess ? (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center">
              <div className="flex justify-center mb-4">
                <CheckCircle className="w-12 h-12 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-green-800 mb-2">
                Account Setup Complete
              </h3>
              <p className="text-green-700 mb-6">
                Your password has been set successfully. You can now log in to
                your account.
              </p>
              <Button
                onClick={() => router.push(ROUTES.LOGIN)}
                className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white rounded-full"
              >
                Go to Login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Password Requirements Notice */}
              <div className="bg-primary-50 border border-primary-200 rounded-xl p-4">
                <div className="flex items-start space-x-3">
                  <Lock className="w-5 h-5 text-primary-600 mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-primary-800">
                    <p className="font-medium mb-1">Password Requirements:</p>
                    <ul className="list-disc list-inside space-y-1 text-primary-700">
                      <li>At least 8 characters long</li>
                      <li>Use a combination of letters and numbers</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Password Field */}
              <div className="space-y-2">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-gray-700"
                >
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="pr-10 h-12 rounded-full"
                    disabled={isVerifying}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Confirm Password Field */}
              <div className="space-y-2">
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-gray-700"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    required
                    className="pr-10 h-12 rounded-full"
                    disabled={isVerifying}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isVerifying || !password || !confirmPassword}
                className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white rounded-full disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Setting Password...
                  </>
                ) : (
                  "Set Password & Accept Invitation"
                )}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

