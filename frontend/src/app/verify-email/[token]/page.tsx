"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToastContext } from "@/providers/ToastProvider";
import { useVerifyEmail } from "@/hooks/api/useAuth";
import { ROUTES } from "@/constants/config";
import { CheckCircle, XCircle, Loader2, Mail } from "lucide-react";

type VerificationStatus = "loading" | "success" | "error" | "expired";

export default function VerifyEmailPage() {
  const [status, setStatus] = useState<VerificationStatus>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  const router = useRouter();
  const params = useParams();
  const { success, error } = useToastContext();
  const verifyEmailMutation = useVerifyEmail();

  const token = params.token as string;

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setErrorMessage("Invalid verification link");
      return;
    }

    // Only trigger the mutation once when the component mounts
    verifyEmailMutation.mutate(token, {
      onSuccess: (data) => {
        setStatus("success");
        success(
          "Email verified successfully! You can now log in to your account."
        );
      },
      onError: (err: any) => {
        const errorMsg =
          err.response?.data?.error?.message || "Failed to verify email";

        if (errorMsg.includes("expired") || errorMsg.includes("invalid")) {
          setStatus("expired");
          setErrorMessage(errorMsg);
        } else {
          setStatus("error");
          setErrorMessage(errorMsg);
        }
      },
    });
  }, [token]); // Only depend on token // Removed success from dependencies

  const handleResendVerification = () => {
    router.push("/verify-email-pending");
  };

  const handleGoToLogin = () => {
    router.push(ROUTES.LOGIN);
  };

  const handleGoToRegister = () => {
    router.push(ROUTES.REGISTER);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="flex justify-center mb-6">
            {status === "loading" && (
              <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-primary-600 animate-spin" />
              </div>
            )}
            {status === "success" && (
              <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-primary-600" />
              </div>
            )}
            {(status === "error" || status === "expired") && (
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <XCircle className="w-6 h-6 text-red-600" />
              </div>
            )}
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {status === "loading" && "Verifying your email..."}
            {status === "success" && "Email verified!"}
            {status === "error" && "Verification failed"}
            {status === "expired" && "Verification link expired"}
          </h1>

          <p className="text-gray-600">
            {status === "loading" &&
              "Please wait while we verify your email address."}
            {status === "success" &&
              "Your email has been successfully verified. You can now log in to your account."}
            {status === "error" &&
              "We couldn't verify your email address. Please try again."}
            {status === "expired" &&
              "This verification link has expired. Please request a new one."}
          </p>
        </div>

        <div className="space-y-6">
          {/* Loading State */}
          {status === "loading" && (
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-6 text-center">
              <Loader2 className="w-8 h-8 text-primary-600 mx-auto mb-4 animate-spin" />
              <p className="text-primary-800">Verifying your email address...</p>
            </div>
          )}

          {/* Success State */}
          {status === "success" && (
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-6 text-center">
              <CheckCircle className="w-12 h-12 text-primary-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-primary-800 mb-2">
                Welcome to the platform!
              </h3>
              <p className="text-primary-700 mb-6">
                Your email has been verified successfully. You can now access
                all features of your account.
              </p>
              <Button
                onClick={handleGoToLogin}
                className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white rounded-full font-medium"
              >
                Log In to Your Account
              </Button>
            </div>
          )}

          {/* Error State */}
          {status === "error" && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
              <XCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-red-800 mb-2">
                Verification Failed
              </h3>
              <p className="text-red-700 mb-4">{errorMessage}</p>
              <div className="space-y-3">
                <Button
                  onClick={handleResendVerification}
                  className="w-full h-12 bg-red-600 hover:bg-red-700 text-white rounded-full font-medium"
                >
                  Try Again
                </Button>
                <Button
                  onClick={handleGoToLogin}
                  variant="outline"
                  className="w-full h-12 rounded-full"
                >
                  Go to Login
                </Button>
              </div>
            </div>
          )}

          {/* Expired State */}
          {status === "expired" && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
              <XCircle className="w-12 h-12 text-yellow-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-yellow-800 mb-2">
                Link Expired
              </h3>
              <p className="text-yellow-700 mb-4">{errorMessage}</p>
              <div className="space-y-3">
                <Button
                  onClick={handleResendVerification}
                  className="w-full h-12 bg-yellow-600 hover:bg-yellow-700 text-white rounded-full font-medium"
                >
                  Request New Verification Email
                </Button>
                <Button
                  onClick={handleGoToRegister}
                  variant="outline"
                  className="w-full h-12 rounded-full"
                >
                  Create New Account
                </Button>
              </div>
            </div>
          )}

          {/* Help Section */}
          {status !== "loading" && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <Mail className="w-5 h-5 text-gray-600 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-gray-700">
                  <p className="font-medium mb-1">Need help?</p>
                  <p>
                    If you're having trouble with email verification, please{" "}
                    <a href="#" className="text-blue-600 hover:underline">
                      contact support
                    </a>
                    .
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
