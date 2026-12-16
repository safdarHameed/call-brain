"use client";

import { useEffect } from "react";
import { useWhitelabelSettings } from "@/contexts/WhitelabelSettingsContext";
import { PLATFORM_CONFIG } from "@/constants/config";

export function TitleProvider() {
  const { websiteTitle, favicon } = useWhitelabelSettings();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const baseTitle = websiteTitle || "CallBrain";
    if (document.title !== baseTitle) {
      document.title = baseTitle;
    }
  }, [websiteTitle]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const head = document.head;
    if (!head) return;
    
    // Check if we're on the platform domain (exact match)
    const isPlatformDomain = window.location.hostname.split(":")[0].toLowerCase() === PLATFORM_CONFIG.DOMAIN;
    
    // Use platform favicon if no favicon is set and we're on a platform domain
    const effectiveFavicon = favicon || (isPlatformDomain ? "/platform-favicon.png" : null);

    // Clean up any previous dynamic links we may have created
    head
      .querySelectorAll<HTMLLinkElement>("link[data-dynamic-favicon]")
      .forEach((link) => link.remove());

    const setHref = (link: HTMLLinkElement, url: string) => {
      if (link.href === url) return;
      link.href = url;
      link.dataset.faviconManaged = "true";
    };

    const getCacheBustedUrl = (url: string) => {
      const separator = url.includes("?") ? "&" : "?";
      return `${url}${separator}v=${Date.now()}`;
    };

    const removeUnmanagedIcons = () => {
      head
        .querySelectorAll<HTMLLinkElement>(
          "link[rel='icon'], link[rel='apple-touch-icon']"
        )
        .forEach((link) => {
          if (!link.dataset.faviconManaged) {
            link.remove();
          }
        });
    };

    if (!effectiveFavicon) {
      head
        .querySelectorAll<HTMLLinkElement>(
          "link[rel='icon'][data-favicon-managed], link[rel='apple-touch-icon'][data-favicon-managed]"
        )
        .forEach((link) => {
          delete link.dataset.faviconManaged;
        });
      return;
    }

    const faviconUrl = getCacheBustedUrl(effectiveFavicon);

    const updateLinks = (rel: string) => {
      let links = Array.from(
        head.querySelectorAll<HTMLLinkElement>(`link[rel='${rel}']`)
      );

      if (links.length === 0) {
        const link = document.createElement("link");
        link.rel = rel;
        head.appendChild(link);
        links = [link];
      }

      links.forEach((link) => {
        setHref(link, faviconUrl);
        if (rel === "icon") {
          link.type = effectiveFavicon.endsWith(".ico") ? "image/x-icon" : "image/png";
        }
      });
    };

    updateLinks("icon");
    updateLinks("apple-touch-icon");
    removeUnmanagedIcons();

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (
            node instanceof HTMLLinkElement &&
            (node.rel === "icon" || node.rel === "apple-touch-icon")
          ) {
            setHref(node, faviconUrl);
            if (node.rel === "icon") {
              node.type = effectiveFavicon.endsWith(".ico") ? "image/x-icon" : "image/png";
            }
          }
        });
      }
    });

    observer.observe(head, { childList: true, subtree: false });

    return () => {
      observer.disconnect();
    };
  }, [favicon]);

  return null;
}
