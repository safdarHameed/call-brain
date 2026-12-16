"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToastContext } from "@/providers/ToastProvider";
import { useResendVerification } from "@/hooks/api/useAuth";
import { ROUTES } from "@/constants/config";
import { Mail, CheckCircle, RefreshCw, ArrowLeft } from "lucide-react";

export default function VerifyEmailPendingPage() {
  const [email, setEmail] = useState("");
  const [resendSuccess, setResendSuccess] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const router = useRouter();
  const searchParams = useSearchParams();
  const { success, error } = useToastContext();
  const resendVerificationMutation = useResendVerification();

  // Get email from URL params if available
  useEffect(() => {
    const emailFromParams = searchParams.get("email");
    if (emailFromParams && !email) {
      setEmail(emailFromParams);
    }
  }, [searchParams, email]);

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (cooldownSeconds > 0) {
      const timer = setTimeout(() => {
        setCooldownSeconds(cooldownSeconds - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldownSeconds]);

  const handleResendVerification = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      error("Please enter your email address");
      return;
    }

    try {
      await resendVerificationMutation.mutateAsync({ email });
      setResendSuccess(true);
      setCooldownSeconds(120); // 2 minutes = 120 seconds
      success("Verification email sent successfully!");
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        "Failed to send verification email";
      
      // Check if error is about cooldown and extract remaining seconds
      if (err.response?.status === 429 && errorMessage.includes("wait")) {
        const match = errorMessage.match(/(\d+)\s+seconds/);
        if (match) {
          const remainingSeconds = parseInt(match[1], 10);
          setCooldownSeconds(remainingSeconds);
        }
      }
      
      error(errorMessage);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="flex justify-center mb-6">
            <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
              <Mail className="w-6 h-6 text-primary-600" />
            </div>
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Verify your email
          </h1>
          <p className="text-gray-600 mb-6">
            {resendSuccess
              ? "We've sent a verification link to your email address."
              : "Please verify your email address to continue. Enter your email below to receive a verification link."}
          </p>
        </div>

        <div className="space-y-6">
          {/* Email Display - Only show after email has been sent */}
          {email && resendSuccess && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <p className="text-sm text-gray-600 mb-1">
                Verification email sent to:
              </p>
              <p className="font-medium text-gray-900">{email}</p>
            </div>
          )}

          {/* Resend Verification Form */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              {resendSuccess ? "Didn't receive the email?" : "Request Verification Email"}
            </h3>

            <form onSubmit={handleResendVerification} className="space-y-4">
              {resendSuccess && (
                <div className="text-center mb-4">
                  <CheckCircle className="w-8 h-8 text-primary-600 mx-auto mb-2" />
                  <p className="text-primary-700 mb-2">
                    Verification email sent successfully!
                  </p>
                  {cooldownSeconds > 0 && (
                    <p className="text-sm text-gray-600">
                      Please wait before requesting another email.
                    </p>
                  )}
                </div>
              )}
              
              <div>
                <label
                  htmlFor="resend-email"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Email Address
                </label>
                <Input
                  id="resend-email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-12 rounded-lg"
                />
              </div>

              <Button
                type="submit"
                disabled={resendVerificationMutation.isPending || cooldownSeconds > 0}
                className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white rounded-full font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resendVerificationMutation.isPending ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : cooldownSeconds > 0 ? (
                  `Resend in ${Math.floor(cooldownSeconds / 60)}:${String(cooldownSeconds % 60).padStart(2, "0")}`
                ) : resendSuccess ? (
                  "Resend Verification Email"
                ) : (
                  "Send Verification Email"
                )}
              </Button>
            </form>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <Button
              onClick={() => router.push(ROUTES.LOGIN)}
              variant="outline"
              className="w-full h-12 rounded-full border-2 hover:bg-gray-50"
            >
              Go to Login
            </Button>

            <Button
              onClick={() => router.push(ROUTES.REGISTER)}
              variant="outline"
              className="w-full h-12 rounded-full text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Registration
            </Button>
          </div>

          {/* Help Text */}
          <div className="text-center">
            <p className="text-xs text-gray-500">
              Still having trouble?{" "}
              <a
                href="#"
                className="text-gray-600 hover:text-gray-900 hover:underline"
              >
                Contact support
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
