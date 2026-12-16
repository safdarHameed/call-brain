import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/providers/QueryProvider";
import { AuthProvider } from "@/contexts/AuthContext";
import { ToastProvider } from "@/providers/ToastProvider";
import { WhitelabelSettingsProvider } from "@/contexts/WhitelabelSettingsContext";
import { TitleProvider } from "@/components/TitleProvider";
import { headers } from "next/headers";
import { PLATFORM_CONFIG } from "@/constants/config";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const host = headersList.get("host") || "";
  const domain = host.split(":")[0].toLowerCase();

  // Skip for platform domain (exact match)
  if (domain === PLATFORM_CONFIG.DOMAIN) {
    return {
      title: "CallBrain",
      description: "AI-powered voice agent platform for agencies and clients",
      icons: [
        {
          rel: "icon",
          url: "/platform-favicon.png",
          type: "image/png",
        },
        {
          rel: "icon",
          url: "/platform-favicon.png",
          type: "image/png",
          sizes: "32x32",
        },
        {
          rel: "icon",
          url: "/platform-favicon.png",
          type: "image/png",
          sizes: "16x16",
        },
        {
          rel: "apple-touch-icon",
          url: "/platform-favicon.png",
        },
      ],
    };
  }

  try {
    const API_BASE =
      process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1";
    const res = await fetch(`${API_BASE}/agency/whitelabel/${domain}`, {
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      const branding = data.data?.agency?.branding;

      return {
        title: branding?.websiteTitle || "CallBrain",
        description: "AI-powered voice agent platform for agencies and clients",
        icons: branding?.favicon
          ? [
              {
                rel: "icon",
                url: branding.favicon,
                type: "image/x-icon",
              },
              {
                rel: "icon",
                url: branding.favicon,
                type: "image/png",
                sizes: "32x32",
              },
              {
                rel: "icon",
                url: branding.favicon,
                type: "image/png",
                sizes: "16x16",
              },
              {
                rel: "apple-touch-icon",
                url: branding.favicon,
              },
            ]
          : [
              {
                rel: "icon",
                url: "/favicon.ico",
                type: "image/x-icon",
              },
              {
                rel: "icon",
                url: "/favicon.ico",
                type: "image/png",
                sizes: "32x32",
              },
              {
                rel: "icon",
                url: "/favicon.ico",
                type: "image/png",
                sizes: "16x16",
              },
              {
                rel: "apple-touch-icon",
                url: "/favicon.ico",
              },
            ],
      };
    }
  } catch (error) {
    console.error("Failed to fetch whitelabel settings for metadata:", error);
  }

  return {
    title: "CallBrain",
    description: "AI-powered voice agent platform for agencies and clients",
    icons: [
      {
        rel: "icon",
        url: "/favicon.ico",
        type: "image/x-icon",
      },
      {
        rel: "icon",
        url: "/favicon.ico",
        type: "image/png",
        sizes: "32x32",
      },
      {
        rel: "icon",
        url: "/favicon.ico",
        type: "image/png",
        sizes: "16x16",
      },
      {
        rel: "apple-touch-icon",
        url: "/favicon.ico",
      },
    ],
  };
}

async function getInitialWhitelabelSettings() {
  const headersList = await headers();
  const host = headersList.get("host") || "";
  const domain = host.split(":")[0].toLowerCase();

  // Skip for platform domain (exact match)
  if (domain === PLATFORM_CONFIG.DOMAIN) {
    return null;
  }

  try {
    const API_BASE =
      process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1";
    const res = await fetch(`${API_BASE}/agency/whitelabel/${domain}`, {
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      return data.data; // Return the complete whitelabel settings
    }
  } catch (error) {
    console.error("Failed to fetch whitelabel settings:", error);
  }

  return null;
}
// Root Layout for the app
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialWhitelabelSettings = await getInitialWhitelabelSettings();

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        suppressHydrationWarning
      >
        <QueryProvider>
          <AuthProvider>
            <WhitelabelSettingsProvider
              initialSettings={initialWhitelabelSettings}
            >
              <TitleProvider />
              <ToastProvider>{children}</ToastProvider>
            </WhitelabelSettingsProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
