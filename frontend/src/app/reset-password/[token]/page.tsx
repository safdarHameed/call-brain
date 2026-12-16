"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useResetPassword, useClientResetPassword } from "@/hooks/api/useAuth";
import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import { useToastContext } from "@/providers/ToastProvider";
import { ROUTES } from "@/constants/config";
import { Eye, EyeOff, Lock, CheckCircle, XCircle } from "lucide-react";

// Helper to check if on main platform domain
const isPlatformDomain = (hostname: string) => {
  const platformDomain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "app.callbrain.io";
  return hostname.toLowerCase() === platformDomain.toLowerCase();
};

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [isAgencyDomain, setIsAgencyDomain] = useState(false);

  const router = useRouter();
  const params = useParams();
  const resetPasswordMutation = useResetPassword();
  const clientResetPasswordMutation = useClientResetPassword();
  const { success, error } = useToastContext();
  const { companyName, logo } = useWhitelabelSettings();

  const token = params.token as string;

  // Detect if on agency domain
  useEffect(() => {
    const hostname = window.location.hostname.toLowerCase();
    const platformDomain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "app.callbrain.io";
    setIsAgencyDomain(hostname !== platformDomain.toLowerCase());
  }, []);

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
      // Use client reset password if on agency domain, otherwise use regular reset password
      if (isAgencyDomain) {
        await clientResetPasswordMutation.mutateAsync({ token, password });
      } else {
        await resetPasswordMutation.mutateAsync({ token, password });
      }
      setResetSuccess(true);
      success(
        "Password reset successful! You can now log in with your new password."
      );
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "Failed to reset password";
      error(errorMessage);
    }
  };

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
            {resetSuccess ? "Password Reset Complete" : "Set New Password"}
          </h1>
          <p className="text-gray-600">
            {resetSuccess
              ? "Your password has been reset successfully."
              : "Create a new password for your account."}
          </p>
        </div>

        <div className="space-y-6">
          {resetSuccess ? (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center">
              <div className="flex justify-center mb-4">
                <CheckCircle className="w-12 h-12 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-green-800 mb-2">
                Password Reset Successful
              </h3>
              <p className="text-green-700 mb-6">
                Your password has been reset successfully. You can now log in to
                your account with your new password.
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
                    <p className="font-medium mb-1">Password requirements</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>At least 8 characters long</li>
                      <li>Include both letters and numbers</li>
                      <li>Include at least one special character</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* New Password Field */}
              <div className="space-y-2">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-gray-700"
                >
                  New Password
                </label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter new password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-12 border-gray-300 text-gray-900 placeholder-gray-400 focus:border-primary-500 focus:ring-primary-500 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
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
                  Confirm New Password
                </label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="h-12 border-gray-300 text-gray-900 placeholder-gray-400 focus:border-primary-500 focus:ring-primary-500 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white font-medium rounded-full transition-all duration-200"
                disabled={resetPasswordMutation.isPending || clientResetPasswordMutation.isPending}
              >
                {(resetPasswordMutation.isPending || clientResetPasswordMutation.isPending)
                  ? "Resetting password..."
                  : "Reset Password"}
              </Button>

              {/* Back to Login */}
              <div className="text-center">
                <Link
                  href={ROUTES.LOGIN}
                  className="text-sm text-primary-500 hover:text-primary-600 font-medium"
                >
                  Cancel and return to login
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
