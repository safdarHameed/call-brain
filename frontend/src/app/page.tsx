"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ROUTES } from "@/constants/config";
import { useAuth } from "@/contexts/AuthContext";
import { CustomLoader } from "@/components/ui/custom-loader";

export default function Home() {
  const router = useRouter();
  const { state } = useAuth();

  useEffect(() => {
    // If user is authenticated, redirect to appropriate dashboard
    if (state.isAuthenticated && state.user) {
      switch (state.user.role) {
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
          router.push(ROUTES.LOGIN);
      }
    } else {
      // If not authenticated, redirect to login
      router.push(ROUTES.LOGIN);
    }
  }, [state.isAuthenticated, state.user, router]);

  // Show loading while redirecting
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <CustomLoader size="lg" className="mx-auto" />
        <p className="mt-2 text-gray-600">Redirecting...</p>
      </div>
    </div>
  );
}
