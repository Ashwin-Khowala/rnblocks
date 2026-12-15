"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import posthog from "posthog-js/full/no-external";
import { PostHogProvider } from "posthog-js/react";
import {
  ensurePostHogInitialized,
  trackError,
  trackEvent,
} from "@/lib/analytics";

const ROUTE_SECTIONS: Record<string, string[]> = {
  "/": [
    "hero",
    "components",
    "workflow",
    "manifesto",
    "runtime",
    "community",
    "final-cta",
  ],
};

const BLOCK_DETAIL_SECTIONS = [
  "preview",
  "installation",
  "usage",
  "props",
  "accessibility",
];

/**
 * Provides PostHog context (`usePostHog`), initializes `posthog-js` strictly
 * post-hydration, tracks active foreground engagement & section visibility
 * funnels, and captures uncaught browser errors and rejections.
 */
export function ClientTelemetryMonitor({
  children,
}: {
  children?: React.ReactNode;
}) {
  const pathname = usePathname();

  useEffect(() => {
    ensurePostHogInitialized();
  }, []);

  // Uncaught error & rejection capture
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      trackError("client_error", {
        message: event.message || "Uncaught window error",
        source: event.filename ? event.filename.split("/").pop() || "script" : "window",
        line: event.lineno || 0,
        path: pathname || "/",
      });
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === "string"
            ? event.reason
            : "Unhandled promise rejection";

      trackError("client_error", {
        message: reason,
        source: "unhandledrejection",
        path: pathname || "/",
      });
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, [pathname]);

  // Active time spent, max scroll depth, and section traction funnel per route
  useEffect(() => {
    const currentPath = pathname || "/";
    let activeSeconds = 0;
    let lastInteractionAt = Date.now();
    let maxScrollPct = 0;
    let flushedForSegment = false;
    const seenSections = new Set<string>();

    const updateScroll = () => {
      lastInteractionAt = Date.now();
      const doc = document.documentElement;
      const scrollable = Math.max(0, doc.scrollHeight - window.innerHeight);
      const pct =
        scrollable > 0
          ? Math.min(100, Math.round((window.scrollY / scrollable) * 100))
          : 100;
      if (pct > maxScrollPct) {
        maxScrollPct = pct;
      }
    };

    const markActive = () => {
      lastInteractionAt = Date.now();
      flushedForSegment = false;
    };

    // Count active foreground seconds (excludes backgrounded or >30s idle tabs)
    const tickTimer = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastInteractionAt < 30_000
      ) {
        activeSeconds += 1;
        flushedForSegment = false;
      }
    }, 1000);

    const flushEngagement = (reason: "route_change" | "hidden" | "pagehide") => {
      if (flushedForSegment || activeSeconds < 1) return;
      flushedForSegment = true;
      const blockSlug = currentPath.startsWith("/blocks/")
        ? currentPath.slice("/blocks/".length).split("/")[0]
        : undefined;

      trackEvent("page_engagement", {
        path: currentPath,
        block: blockSlug,
        activeSeconds,
        maxScrollPct,
        sectionsCount: seenSections.size,
        isBounceLike: activeSeconds < 10 && maxScrollPct < 25,
        reason,
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        flushEngagement("hidden");
      } else {
        lastInteractionAt = Date.now();
      }
    };

    const handlePageHide = () => flushEngagement("pagehide");

    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("pointerdown", markActive, { passive: true });
    window.addEventListener("keydown", markActive, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);

    // Observe key sections to measure exact traction / drop-off points
    const sectionIds =
      ROUTE_SECTIONS[currentPath] ||
      (currentPath.startsWith("/blocks/") && currentPath !== "/blocks"
        ? BLOCK_DETAIL_SECTIONS
        : []);

    let observer: IntersectionObserver | null = null;
    if (sectionIds.length > 0 && typeof IntersectionObserver !== "undefined") {
      const blockSlug = currentPath.startsWith("/blocks/")
        ? currentPath.slice("/blocks/".length).split("/")[0]
        : undefined;

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const id = entry.target.id;
            if (!id || seenSections.has(id)) continue;
            seenSections.add(id);
            trackEvent("section_viewed", {
              path: currentPath,
              block: blockSlug,
              section: id,
              order: seenSections.size,
            });
          }
        },
        { threshold: 0.3 }
      );

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      }
    }

    return () => {
      window.clearInterval(tickTimer);
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("pointerdown", markActive);
      window.removeEventListener("keydown", markActive);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      observer?.disconnect();
      flushEngagement("route_change");
    };
  }, [pathname]);

  return <PostHogProvider client={posthog}>{children}</PostHogProvider>;
}
