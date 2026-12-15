"use client";

import posthog from "posthog-js/full/no-external";

export type AnalyticsPrimitive = string | number | boolean | null;
export type AnalyticsProperties = Record<string, AnalyticsPrimitive | undefined>;

/**
 * Canonical snake_case event catalog for RNBlocks (PostHog + Vercel Analytics).
 * Adding an event here ensures type-checked event names across the app.
 */
export type AnalyticsEventName =
  | "view_block"
  | "block_not_found"
  | "switch_block_tab"
  | "preview_interaction"
  | "code_viewer_file_select"
  | "install_tab_change"
  | "package_manager_select"
  | "inspector_action"
  | "workbench_interaction"
  | "search_blocks"
  | "empty_search_result"
  | "filter_blocks"
  | "open_search_shortcut"
  | "showcase_expand_toggle"
  | "copy_code"
  | "manual_code_copy"
  | "outbound_link_click"
  | "replay_animation"
  | "inspect_block"
  | "page_not_found"
  | "page_engagement"
  | "section_viewed"
  | "cta_click"
  | AnalyticsErrorEventName;

export type AnalyticsErrorEventName =
  | "client_error"
  | "preview_render_error"
  | "app_error"
  | "clipboard_error";

const MAX_PROP_LENGTH = 255;
const reportedClientErrors = new Set<string>();
const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
let posthogInitialized = false;
let warnedMissingKey = false;

const PROXY_ENDPOINT_REWRITES: ReadonlyArray<readonly [string, string]> = [
  ["/i/v0/e", "/m"],
  ["/array", "/cfg"],
  ["/flags", "/f"],
  ["/decide", "/d"],
  ["/e", "/p"],
  ["/s", "/r"],
];

function rewriteProxyUrl(url: URL, proxyPrefix: string): URL {
  if (!url.pathname.startsWith(`${proxyPrefix}/`)) return url;

  const subPath = url.pathname.slice(proxyPrefix.length);
  for (const [from, to] of PROXY_ENDPOINT_REWRITES) {
    if (subPath === from || subPath.startsWith(`${from}/`)) {
      url.pathname = `${proxyPrefix}${to}${subPath.slice(from.length)}`;
      return url;
    }
  }
  return url;
}

/**
 * Idempotent post-hydration initializer so child `useEffect` hooks that fire
 * before parent `useEffect` hooks never call `posthog.capture` uninitialized.
 */
export function ensurePostHogInitialized(): boolean {
  if (typeof window === "undefined") return false;
  if (!posthogKey) {
    if (process.env.NODE_ENV === "development" && !warnedMissingKey) {
      warnedMissingKey = true;
      console.error(
        "NEXT_PUBLIC_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_KEY is configured"
      );
    }
    return false;
  }
  if (posthogInitialized || posthog.__loaded) {
    posthogInitialized = true;
    return true;
  }

  posthogInitialized = true;
  const region =
    process.env.NEXT_PUBLIC_POSTHOG_REGION === "us" ? "us" : "eu";
  const uiHost =
    process.env.NEXT_PUBLIC_POSTHOG_UI_HOST ||
    `https://${region}.posthog.com`;

  const configuredHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  const apiHost =
    !configuredHost || configuredHost === "/ingest"
      ? "/rnb-v1"
      : configuredHost;
  const proxyPrefix = apiHost.startsWith("/")
    ? apiHost.replace(/\/$/, "")
    : null;

  posthog.init(posthogKey, {
    api_host: apiHost,
    ui_host: uiHost,
    defaults: "2026-08-30",
    disable_external_dependency_loading: true,
    rewriteRequestPath: proxyPrefix
      ? (url) => rewriteProxyUrl(url, proxyPrefix)
      : undefined,
    capture_pageview: "history_change",
    capture_pageleave: true,
    autocapture: true,
    capture_dead_clicks: true,
    capture_heatmaps: true,
    capture_performance: true,
    capture_exceptions: true,
    person_profiles: "identified_only",
    loaded: (ph) => {
      if (typeof window !== "undefined") {
        (window as unknown as { posthog?: typeof ph }).posthog = ph;
      }
    },
  });

  return true;
}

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
 * Safe wrapper that sends custom events to PostHog (full properties,
 * session replays, funnels) and never throws if analytics scripts are blocked.
 */
export function trackEvent(
  eventName: AnalyticsEventName,
  properties?: AnalyticsProperties
): void {
  if (typeof window === "undefined") return;
  const cleanProps = sanitizeProperties(properties);

  if (ensurePostHogInitialized()) {
    try {
      posthog.capture(eventName, cleanProps);
    } catch {
      // Safe no-op if PostHog is not initialized or blocked
    }
  }
}

/**
 * Deduplicated client error reporter so repeating render/runtime errors
 * do not flood event quotas while still surfacing real visitor issues
 * in PostHog Error Tracking and custom event logs.
 */
export function trackError(
  eventName: AnalyticsErrorEventName,
  properties: AnalyticsProperties
): void {
  const dedupeKey = `${eventName}:${String(properties.block || "")}:${String(properties.message || "")}`;
  if (reportedClientErrors.has(dedupeKey)) return;
  if (reportedClientErrors.size >= 25) return;
  reportedClientErrors.add(dedupeKey);

  if (ensurePostHogInitialized()) {
    try {
      const errMsg =
        typeof properties.message === "string"
          ? properties.message
          : eventName;
      posthog.captureException(new Error(`[${eventName}] ${errMsg}`), {
        ...sanitizeProperties(properties),
        error_category: eventName,
      });
    } catch {
      // Safe no-op
    }
  }

  trackEvent(eventName, properties);
}
