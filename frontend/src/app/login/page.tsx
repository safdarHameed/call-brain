"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogin } from "@/hooks/api/useAuth";
import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import { useToastContext } from "@/providers/ToastProvider";
import { ROUTES } from "@/constants/config";
import { Eye, EyeOff, Mail, Lock, Loader2 } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [brandingReady, setBrandingReady] = useState(false);

  const router = useRouter();
  const loginMutation = useLogin();
  const { success } = useToastContext();

  // Get agency branding from WhitelabelSettingsProvider
  const { companyName, logo, isAgencyBranded, isLoading } =
    useWhitelabelSettings();

  // Add this state near the other state variables at the top
  const [isAgencyDomain, setIsAgencyDomain] = useState(false);

  // Check if on main platform domain (for showing register/forgot password links)
  useEffect(() => {
    const hostname = window.location.hostname.toLowerCase();
    const platformDomain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "app.callbrain.io";
    setIsAgencyDomain(hostname === platformDomain.toLowerCase());
  }, []);

  // Set branding ready after a short delay to ensure CSS variables are applied
  useEffect(() => {
    if (!isLoading) {
      // Small delay to ensure CSS variables are applied to DOM
      const timer = setTimeout(() => {
        setBrandingReady(true);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isLoading]);

  // Note: WhitelabelSettingsProvider already handles CSS injection and favicon/title

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    handleLogin();
  };

  const handleLogin = () => {
    setErrorMessage(""); // Clear previous errors

    if (!email || !password) {
      setErrorMessage("Please fill in all fields");
      return;
    }

    loginMutation.mutate(
      { email, password },
      {
        onSuccess: (data) => {
          success("Login successful! Redirecting...");

          // Role-based redirect
          if (data.user) {
            switch (data.user.role) {
              case "admin":
                router.push(ROUTES.ADMIN);
                break;
              case "agency":
                router.push(ROUTES.AGENCY);
                break;
              case "client":
                router.push(ROUTES.CLIENT);
                break;
              default:
                router.push(ROUTES.AGENCY); // fallback
            }
          } else {
            router.push(ROUTES.AGENCY); // fallback if no user data
          }
        },
        onError: (err: any) => {
          const errorMessage =
            err.response?.data?.message || err.response?.data?.error?.message;

          if (err.response?.status === 403) {
            if (errorMessage?.includes("platform domain")) {
              setErrorMessage(
                "Only admin and agency users can login on this platform. Please use your agency's domain to login."
              );
            } else if (errorMessage?.includes("Access denied on this domain")) {
              setErrorMessage(
                "Access denied on this domain. Please contact your agency administrator."
              );
            } else if (
              errorMessage?.toLowerCase().includes("verify your email") ||
              errorMessage?.toLowerCase().includes("email verification") ||
              errorMessage?.toLowerCase().includes("verification link")
            ) {
              // Redirect to email verification page with email parameter
              router.push(`/verify-email-pending?email=${encodeURIComponent(email)}`);
              return;
            } else {
              setErrorMessage(
                "Access denied. Please check your credentials and try again."
              );
            }
          } else {
            setErrorMessage(
              errorMessage ||
              "Login failed. Please check your credentials and try again."
            );
          }
        },
      }
    );
  };

  // Show loading screen while branding is being applied
  if (!brandingReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
          <p className="text-gray-500 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8 bg-gray-50">
      <div className="w-full max-w-md space-y-6">
        {/* Logo */}
        <div className="text-center">
          <div className="flex items-center justify-center mb-8">
            {logo ? (
              <img
                src={logo}
                alt={companyName || "Logo"}
                className="h-14 object-contain"
              />
            ) : (
              <img
                src="/callbrain-logo.png"
                alt="CallBrain logo"
                className="h-14 object-contain"
                  />                                                                       
            )}
          </div>

          {/* Sign In Heading with Company Name */}
          <h1 className="text-2xl font-bold text-gray-900 text-left mb-6">
            Sign In To{" "}
            <span className="text-primary-500">
              {companyName || "CallBrain"}
            </span>
          </h1>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl border-2 border-primary-500 p-8 space-y-6">
          {/* Error Message */}
            {errorMessage && (
            <div className="p-4 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl">
                {errorMessage.includes("verify your email") ? (
                  <p>Email verification required</p>
                ) : (
                  <p>{errorMessage}</p>
                )}
              </div>
            )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email Field */}
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700"
              >
                Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
              <Input
                id="email"
                type="email"
                  placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                  className="h-12 pl-12 text-gray-900 placeholder-gray-400 border-gray-300 rounded-lg focus:border-primary-500 focus:ring-primary-500"
              />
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
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-12 pl-12 pr-12 text-gray-900 placeholder-gray-400 border-gray-300 rounded-lg focus:border-primary-500 focus:ring-primary-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Forgot Password Link */}
            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-sm text-primary-500 hover:text-primary-600 font-medium transition-colors"
              >
                Forgot Password?
              </Link>
            </div>

            {/* Sign In Button */}
            <Button
              type="submit"
              className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white font-medium rounded-full transition-all duration-200"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </div>

        {/* Footer Links - Only show on main platform domain */}
        {isAgencyDomain && (
          <div className="text-center">
            <Link
              href={ROUTES.REGISTER}
              className="text-sm text-primary-500 hover:text-primary-600 font-medium transition-colors"
            >
              Create Account
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
