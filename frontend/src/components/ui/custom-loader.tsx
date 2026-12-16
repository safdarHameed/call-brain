"use client";

import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import { useLoaderSettings } from "@/hooks/useLoaderSettings";

interface CustomLoaderProps {
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  overrideType?: string;
  overrideSize?: string;
}

export function CustomLoader({
  size = "md",
  className = "",
  overrideType,
  overrideSize,
}: CustomLoaderProps) {
  const { brandColor, loaderType, loaderSize } = useWhitelabelSettings();
  const { loaderType: overrideLoaderType, loaderSize: overrideLoaderSize } =
    useLoaderSettings({
      overrideType,
      overrideSize,
    });

  // Use prop size if provided, otherwise use whitelabel setting
  const finalSize = size !== "md" ? size : overrideLoaderSize || loaderSize;
  const finalLoaderType = overrideLoaderType || loaderType;

  // Size classes for different loader types
  const sizeClasses = {
    xs: "w-3 h-3",
    sm: "w-4 h-4",
    md: "w-6 h-6",
    lg: "w-8 h-8",
  };

  const renderLoader = () => {
    const sizeClass = sizeClasses[finalSize];

    switch (finalLoaderType) {
      case "infinity":
        return (
          <div
            className={`${sizeClass} border-2 border-t-transparent rounded-full animate-spin ${className}`}
            style={{
              borderColor: `${brandColor} transparent ${brandColor} transparent`,
              borderTopColor: "transparent",
            }}
          />
        );

      case "spinner":
        return (
          <div
            className={`${sizeClass} border-2 border-gray-200 border-t-transparent rounded-full animate-spin ${className}`}
            style={{ borderTopColor: brandColor }}
          />
        );

      case "dots":
        return (
          <div className={`flex space-x-1 ${className}`}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`${sizeClass} rounded-full animate-pulse`}
                style={{
                  backgroundColor: brandColor,
                  animationDelay: `${i * 0.2}s`,
                }}
              />
            ))}
          </div>
        );

      case "ring":
        return (
          <div
            className={`${sizeClass} border-2 border-gray-200 border-t-transparent rounded-full animate-spin ${className}`}
            style={{ borderTopColor: brandColor }}
          />
        );

      case "ball":
        return (
          <div className={`${className}`}>
            <div
              className={`${sizeClass} rounded-full animate-bounce`}
              style={{ backgroundColor: brandColor }}
            />
          </div>
        );

      case "bars":
        return (
          <div className={`flex space-x-1 ${className}`}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`${sizeClass} rounded animate-pulse`}
                style={{
                  backgroundColor: brandColor,
                  animationDelay: `${i * 0.1}s`,
                  width:
                    finalSize === "xs"
                      ? "2px"
                      : finalSize === "sm"
                      ? "3px"
                      : finalSize === "md"
                      ? "4px"
                      : "6px",
                }}
              />
            ))}
          </div>
        );

      default:
        return (
          <div
            className={`${sizeClass} border-2 border-t-transparent rounded-full animate-spin ${className}`}
            style={{
              borderColor: `${brandColor} transparent ${brandColor} transparent`,
              borderTopColor: "transparent",
            }}
          />
        );
    }
  };

  return renderLoader();
}
