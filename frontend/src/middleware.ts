import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PLATFORM_CONFIG, API_CONFIG } from "@/constants/config";
// Middelwaree
export async function middleware(req: NextRequest) {
  const host = req.headers.get("host") || "";
  const domain = host.split(":")[0].toLowerCase();

  // Check if domain is exactly the platform domain (e.g., app.callbrain.io)
  const isPlatform = domain === PLATFORM_CONFIG.DOMAIN;

  // Check if domain is a subdomain of base domain (e.g., demo.callbrain.io)
  const isAgencySubdomain = domain.endsWith(`.${PLATFORM_CONFIG.BASE_DOMAIN}`);

  const isLocal = domain.endsWith(".local");

  // Allow platform domain and local domains through without backend check
  if (isPlatform || isLocal) {
    return NextResponse.next();
  }

  // For agency subdomains, check backend to see if agency exists
  if (isAgencySubdomain) {
    // Will be handled by backend check below
  }

  // Call backend to check if domain is tied to a real agency
  const API_BASE = API_CONFIG.BASE_URL;

  try {
    const res = await fetch(`${API_BASE}/agency/whitelabel/${domain}`);

    if (res.status === 404) {
      // If agency not found, rewrite to /404 (custom page)
      return NextResponse.rewrite(new URL("/404", req.url));
    }

    if (res.status === 200) {
      const data = await res.json();
      // If it's a platform domain without an agency, allow through (for platform login)
      if (data.data?.isPlatformDomain && !data.data?.agency) {
        return NextResponse.next();
      }
      // If agency found, allow through
      if (data.data?.agency) {
        return NextResponse.next();
      }
    }

    // Any other status – allow through
    return NextResponse.next();
  } catch (err) {
    console.error("Middleware domain check failed:", err);
    return NextResponse.next(); // fallback on error
  }
}

// Required config to activate middleware
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
};
