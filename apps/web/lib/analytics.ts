"use client";

import { track } from "@vercel/analytics";

export type AnalyticsPrimitive = string | number | boolean | null;
export type AnalyticsProperties = Record<string, AnalyticsPrimitive | undefined>;

const MAX_PROP_LENGTH = 255;
const reportedClientErrors = new Set<string>();

function sanitizeProperties(
  properties?: AnalyticsProperties
): Record<string, AnalyticsPrimitive> | undefined {
  if (!properties) return undefined;

  const clean: Record<string, AnalyticsPrimitive> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined) continue;
    if (typeof value === "string") {
      clean[key] =
        value.length > MAX_PROP_LENGTH
          ? `${value.slice(0, MAX_PROP_LENGTH - 3)}...`
          : value;
    } else if (
      typeof value === "number" ||
      typeof value === "boolean" ||
      value === null
    ) {
      clean[key] = value;
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/**
 * Safe wrapper around Vercel Web Analytics `track` that enforces
 * flat primitives, caps string values to Vercel's 255-char limit,
 * and never throws if analytics is blocked by an ad-blocker.
 */
export function trackEvent(
  eventName: string,
  properties?: AnalyticsProperties
): void {
  if (typeof window === "undefined") return;
  try {
    const cleanProps = sanitizeProperties(properties);
    track(eventName, cleanProps);
  } catch {
    // Safe no-op when analytics is blocked or unavailable
  }
}

/**
 * Deduplicated client error reporter so repeating render/runtime errors
 * do not flood event quotas while still surfacing real visitor issues.
 */
export function trackError(
  eventName: "client_error" | "preview_render_error" | "app_error" | "clipboard_error",
  properties: AnalyticsProperties
): void {
  const dedupeKey = `${eventName}:${String(properties.block || "")}:${String(properties.message || "")}`;
  if (reportedClientErrors.has(dedupeKey)) return;
  if (reportedClientErrors.size >= 25) return;
  reportedClientErrors.add(dedupeKey);
  trackEvent(eventName, properties);
}
