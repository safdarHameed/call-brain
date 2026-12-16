"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRegister } from "@/hooks/api/useAuth";
import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import { useToastContext } from "@/providers/ToastProvider";
import { ROUTES } from "@/constants/config";
import {
  Eye,
  EyeOff,
  CheckCircle,
  CircleCheck,
  Sparkles,
  Rocket,
  Headphones,
  ChevronDown,
} from "lucide-react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import "@/app/phone-input.css"; // Custom styles for overriding

// Helper to check if on main platform domain
const isPlatformDomain = (hostname: string) => {
  const platformDomain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "app.callbrain.io";
  return hostname.toLowerCase() === platformDomain.toLowerCase();
};

const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "Germany",
  "France",
  "Netherlands",
  "Spain",
  "Italy",
  "Brazil",
  "Mexico",
  "India",
  "Japan",
  "South Korea",
  "Singapore",
  "United Arab Emirates",
  "South Africa",
  "New Zealand",
  "Ireland",
  "Sweden",
  "Norway",
  "Denmark",
  "Finland",
  "Belgium",
  "Switzerland",
  "Austria",
  "Poland",
  "Portugal",
  "Other",
];

const VOICE_AI_STAGES = [
  { id: "starting", label: "I'm Just Starting Out." },
  { id: "building", label: "I'm building (not ready for clients yet)." },
  {
    id: "almost-ready",
    label: "I'm building (and I'm almost ready to deploy).",
  },
  { id: "live", label: "I have a few Voice AI assistants live with clients." },
  { id: "crushing", label: "I'm crushing it!" },
];

export default function RegisterPage() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [country, setCountry] = useState("");
  const [voiceAIStage, setVoiceAIStage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);

  const router = useRouter();
  const registerMutation = useRegister();
  const { success, error } = useToastContext();
  const {
    companyName: brandedCompanyName,
    logo,
    isAgencyBranded,
  } = useWhitelabelSettings();

  // Redirect to login if not on platform domain
  useEffect(() => {
    const hostname = window.location.hostname;
    if (!isPlatformDomain(hostname)) {
      router.replace(ROUTES.LOGIN);
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    e.preventDefault();
    if (!firstName || !lastName || !email || !phoneNumber || !companyName || !country) {
      error("Please fill in all required fields");
      return;
    }

    if (password !== confirmPassword) {
      error("Passwords do not match");
      return;
    }

    // Password validation
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!passwordRegex.test(password)) {
      error(
        "Password must be at least 8 characters long and include at least one uppercase letter, one lowercase letter, and one number."
      );
      return;
    }

    try {
      await registerMutation.mutateAsync({
        email,
        password,
        role: "agency",
        firstName,
        lastName,
        companyName,
        country,
        voiceAIStage,
        phoneNumber,
      });
      setRegistrationSuccess(true);
      success(
        "Account created successfully! Please check your email to verify your account."
      );
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.error?.message ||
        "Registration failed. Please try again.";
      error(errorMessage);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-[45%] bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] p-12 flex-col justify-center relative overflow-hidden">
        {/* Decorative circles */}
        <div className="absolute top-20 -left-20 w-64 h-64 rounded-full bg-white/5" />
        <div className="absolute bottom-20 -right-20 w-80 h-80 rounded-full bg-white/5" />
        <div className="absolute top-1/2 left-1/3 w-40 h-40 rounded-full bg-white/5" />

        <div className="relative z-10 max-w-lg">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-12">
            <img
              src="/callbrain-logo-white.png"
              alt="CallBrain logo"
              className="h-20 object-contain"
            />
          </div>

          {/* Headline */}
          <h1 className="text-4xl lg:text-5xl font-bold text-white mb-6 leading-tight">
            Start Your
            <br />
            Voice AI Agency
            <br />
            Journey
          </h1>

          {/* Subtitle */}
          <p className="text-white/80 text-lg mb-10 leading-relaxed">
            Join hundreds of agencies already scaling with our white-label
            platform and expert support.
          </p>

          {/* Features */}
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                <CircleCheck className="w-5 h-5 text-white" />
              </div>
              <span className="text-white text-base">
                Free 14-day trial, no credit card required
              </span>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <span className="text-white text-base">
                Complete white-label platform
              </span>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                <Headphones className="w-5 h-5 text-white" />
              </div>
              <span className="text-white text-base">
                Expert support included
              </span>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                <Rocket className="w-5 h-5 text-white" />
              </div>
              <span className="text-white text-base">
                Launch in hours, not weeks
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel - Form */}
      <div className="flex-1 flex items-center justify-center bg-white p-6 sm:p-8 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <img
              src="/callbrain-logo.png"
              alt="CallBrain logo"
              className="h-14 object-contain"
            />
          </div>

          {registrationSuccess ? (
            <div className="bg-primary-50 border border-primary-200 rounded-2xl p-8 text-center">
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-10 h-10 text-primary-600" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-primary-800 mb-3">
                Check your email!
              </h3>
              <p className="text-primary-700 mb-6">
                We've sent a verification link to <strong>{email}</strong>
              </p>
              <div className="space-y-3">
                <Button
                  onClick={() =>
                    router.push(
                      `/verify-email-pending?email=${encodeURIComponent(email)}`
                    )
                  }
                  className="w-full h-12 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium"
                >
                  Continue to Verification
                </Button>
                <Button
                  onClick={() => router.push(ROUTES.LOGIN)}
                  variant="outline"
                  className="w-full h-12 rounded-xl"
                >
                  Go to Login
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* First Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  First Name <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  placeholder=""
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  className="h-12 border-gray-300 rounded-lg focus:border-[#0EA5E9] focus:ring-[#0EA5E9]"
                />
              </div>

              {/* Last Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Last Name <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  placeholder=""
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                  className="h-12 border-gray-300 rounded-lg focus:border-[#0EA5E9] focus:ring-[#0EA5E9]"
                />
              </div>

              {/* Email */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Email <span className="text-red-500">*</span>
                </label>
                <Input
                  type="email"
                  placeholder=""
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-12 border-gray-300 rounded-lg focus:border-[#0EA5E9] focus:ring-[#0EA5E9]"
                />
              </div>

              {/* Phone Number */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <div className="phone-input-container">
                  <PhoneInput
                    international
                    defaultCountry="US"
                    value={phoneNumber}
                    onChange={(value) => setPhoneNumber(value || "")}
                    className="h-12 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-background focus-within:ring-2 focus-within:ring-[#0EA5E9] focus-within:border-[#0EA5E9]"
                    placeholder="Enter phone number"
                  />
                </div>
              </div>

              {/* Agency/Company Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Agency/Company Name <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  placeholder=""
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                  className="h-12 border-gray-300 rounded-lg focus:border-[#0EA5E9] focus:ring-[#0EA5E9]"
                />
              </div>

              {/* Country */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Country <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                    className="w-full h-12 px-4 text-left border border-gray-300 rounded-lg bg-white flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-[#0EA5E9] focus:border-[#0EA5E9]"
                  >
                    <span
                      className={country ? "text-gray-900" : "text-gray-400"}
                    >
                      {country || "Select country"}
                    </span>
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  </button>
                  {showCountryDropdown && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {COUNTRIES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setCountry(c);
                            setShowCountryDropdown(false);
                          }}
                          className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors ${
                            country === c
                              ? "bg-[#0EA5E9]/10 text-[#0EA5E9]"
                              : "text-gray-700"
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Password */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder=""
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-12 border-gray-300 rounded-lg focus:border-[#0EA5E9] focus:ring-[#0EA5E9] pr-12"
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
                <p className="text-xs text-gray-500">
                  Min 8 characters, including uppercase, lowercase, and a number
                </p>
              </div>

              {/* Confirm Password */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder=""
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="h-12 border-gray-300 rounded-lg focus:border-[#0EA5E9] focus:ring-[#0EA5E9] pr-12"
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

              {/* Voice AI Stage */}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-gray-700">
                  Where are you in the Voice AI process?
                </label>
                <div className="space-y-2">
                  {VOICE_AI_STAGES.map((stage) => (
                    <label
                      key={stage.id}
                      className="flex items-center gap-3 cursor-pointer group"
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                          voiceAIStage === stage.id
                            ? "border-[#0EA5E9] bg-[#0EA5E9]"
                            : "border-gray-300 group-hover:border-gray-400"
                        }`}
                      >
                        {voiceAIStage === stage.id && (
                          <div className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </div>
                      <input
                        type="radio"
                        name="voiceAIStage"
                        value={stage.id}
                        checked={voiceAIStage === stage.id}
                        onChange={(e) => setVoiceAIStage(e.target.value)}
                        className="sr-only"
                      />
                      <span className="text-sm text-gray-600">
                        {stage.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                className="w-full h-12 bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-medium rounded-full transition-all duration-200 mt-6"
                disabled={registerMutation.isPending}
              >
                {registerMutation.isPending
                  ? "Creating Account..."
                  : "Create Free Account"}
              </Button>

              {/* Sign In Link */}
              <p className="text-center text-sm text-gray-600 mt-4">
                Already have an account?{" "}
                <Link
                  href={ROUTES.LOGIN}
                  className="font-semibold text-[#0EA5E9] hover:text-[#0284C7] transition-colors"
                >
                  Sign in here
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
