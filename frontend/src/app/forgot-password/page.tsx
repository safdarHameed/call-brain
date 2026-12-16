"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useForgotPassword,
  useClientForgotPassword,
} from "@/hooks/api/useAuth";
import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import { useToastContext } from "@/providers/ToastProvider";
import { ROUTES } from "@/constants/config";
import { Mail, CheckCircle, ArrowLeft } from "lucide-react";

// Helper to check if on main platform domain
const isPlatformDomain = (hostname: string) => {
  const platformDomain =
    process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "app.callbrain.io";
  return hostname.toLowerCase() === platformDomain.toLowerCase();
};

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [requestSuccess, setRequestSuccess] = useState(false);
  const [isAgencyDomain, setIsAgencyDomain] = useState(false);

  const router = useRouter();
  const forgotPasswordMutation = useForgotPassword();
  const clientForgotPasswordMutation = useClientForgotPassword();
  const { success, error } = useToastContext();
  const { companyName, logo, isAgencyBranded } = useWhitelabelSettings();

  // Detect if on agency domain
  useEffect(() => {
    const hostname = window.location.hostname.toLowerCase();
    const platformDomain =
      process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "app.callbrain.io";
    setIsAgencyDomain(hostname !== platformDomain.toLowerCase());
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      error("Please enter your email address");
      return;
    }

    try {
      // Use client forgot password if on agency domain, otherwise use regular forgot password
      if (isAgencyDomain) {
        await clientForgotPasswordMutation.mutateAsync({ email });
      } else {
        await forgotPasswordMutation.mutateAsync({ email });
      }
      setRequestSuccess(true);
      success(
        "If an account exists with this email, you will receive password reset instructions."
      );
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "Failed to send reset instructions";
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
                <Mail className="w-7 h-7 text-white" />
              </div>
            )}
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Reset your password
          </h1>
          <p className="text-gray-600">
            Enter your email address and we'll send you instructions to reset
            your password.
          </p>
        </div>

        <div className="space-y-6">
          {requestSuccess ? (
            <div className="bg-primary-50 border border-primary-200 rounded-2xl p-6 text-center">
              <div className="flex justify-center mb-4">
                <CheckCircle className="w-12 h-12 text-primary-600" />
              </div>
              <h3 className="text-lg font-semibold text-primary-800 mb-2">
                Check your email
              </h3>
              <p className="text-primary-700 mb-4">
                If an account exists for <strong>{email}</strong>, you'll
                receive password reset instructions shortly.
              </p>
              <div className="space-y-3">
                <Button
                  onClick={() => router.push(ROUTES.LOGIN)}
                  className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white rounded-full"
                >
                  Return to Login
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setRequestSuccess(false)}
                  className="w-full h-12 rounded-full border-primary-500 text-primary-500 hover:bg-primary-50"
                >
                  Try Another Email
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Email Field */}
              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-gray-700"
                >
                  Email Address
                </label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-12 border-gray-300 text-gray-900 placeholder-gray-400 focus:border-primary-500 focus:ring-primary-500"
                />
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white font-medium rounded-full transition-all duration-200"
                disabled={
                  forgotPasswordMutation.isPending ||
                  clientForgotPasswordMutation.isPending
                }
              >
                {forgotPasswordMutation.isPending ||
                clientForgotPasswordMutation.isPending
                  ? "Sending instructions..."
                  : "Send Reset Instructions"}
              </Button>

              {/* Back to Login */}
              <div className="text-center">
                <Link
                  href={ROUTES.LOGIN}
                  className="inline-flex items-center text-sm text-primary-500 hover:text-primary-600 font-medium"
                >
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  Back to Login
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
