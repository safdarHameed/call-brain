import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ignore TypeScript errors during build
  typescript: {
    ignoreBuildErrors: true,
  },
  // Ignore ESLint errors during build
  eslint: {
    ignoreDuringBuilds: true,
  },

  // Enable custom domains for multi-tenant support
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "https://localhost:4000/api/v1/:path*", // Backend API
      },
    ];
  },

  // Allow custom domains in development
  serverExternalPackages: [],

  // Configure for custom domains
  env: {
    CUSTOM_DOMAINS: "true",
  },
};

export default nextConfig;
