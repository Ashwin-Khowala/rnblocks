export type AgentCategory =
  | "ai_assistant"
  | "ai_crawler"
  | "dev_http_client"
  | "browser";

export interface AgentClassification {
  isAgent: boolean;
  agentCategory: AgentCategory;
  agentName: string;
}

const AI_ASSISTANTS: { pattern: RegExp; name: string }[] = [
  { pattern: /ChatGPT-User/i, name: "ChatGPT-User" },
  { pattern: /OAI-SearchBot/i, name: "OAI-SearchBot" },
  { pattern: /Claude-User/i, name: "Claude-User" },
  { pattern: /Claude-Web/i, name: "Claude-Web" },
  { pattern: /Perplexity-User/i, name: "Perplexity-User" },
  { pattern: /DuckAssistBot/i, name: "DuckAssistBot" },
  { pattern: /MistralAI-User/i, name: "MistralAI-User" },
  { pattern: /Cursor/i, name: "Cursor" },
  { pattern: /Antigravity/i, name: "Antigravity" },
];

const AI_CRAWLERS: { pattern: RegExp; name: string }[] = [
  { pattern: /GPTBot/i, name: "GPTBot" },
  { pattern: /ClaudeBot/i, name: "ClaudeBot" },
  { pattern: /anthropic-ai/i, name: "Anthropic-AI" },
  { pattern: /PerplexityBot/i, name: "PerplexityBot" },
  { pattern: /Google-Extended/i, name: "Google-Extended" },
  { pattern: /Applebot-Extended/i, name: "Applebot-Extended" },
  { pattern: /CCBot/i, name: "CCBot" },
  { pattern: /Bytespider/i, name: "Bytespider" },
  { pattern: /Meta-ExternalAgent|Meta-ExternalFetcher/i, name: "Meta-ExternalAgent" },
  { pattern: /Amazonbot/i, name: "Amazonbot" },
  { pattern: /cohere-ai/i, name: "Cohere-AI" },
];

const DEV_HTTP_CLIENTS: { pattern: RegExp; name: string }[] = [
  { pattern: /\bcurl\//i, name: "curl" },
  { pattern: /\bwget\//i, name: "wget" },
  { pattern: /\bHTTPie\//i, name: "HTTPie" },
  { pattern: /python-requests|python-httpx|aiohttp|urllib/i, name: "python-http" },
  { pattern: /node-fetch|undici|axios|got\//i, name: "node-http" },
  { pattern: /Go-http-client/i, name: "go-http" },
  { pattern: /\bDeno\//i, name: "deno" },
  { pattern: /\bBun\//i, name: "bun" },
  { pattern: /PostmanRuntime|insomnia/i, name: "api-client" },
];

export function classifyAgentRequest(
  userAgent: string | null | undefined,
  acceptHeader?: string | null
): AgentClassification {
  const ua = userAgent || "";

  for (const rule of AI_ASSISTANTS) {
    if (rule.pattern.test(ua)) {
      return { isAgent: true, agentCategory: "ai_assistant", agentName: rule.name };
    }
  }

  for (const rule of AI_CRAWLERS) {
    if (rule.pattern.test(ua)) {
      return { isAgent: true, agentCategory: "ai_crawler", agentName: rule.name };
    }
  }

  for (const rule of DEV_HTTP_CLIENTS) {
    if (rule.pattern.test(ua)) {
      return { isAgent: true, agentCategory: "dev_http_client", agentName: rule.name };
    }
  }

  // Headless or programmatic clients requesting markdown/json directly on page routes
  if (
    acceptHeader &&
    (acceptHeader.includes("text/markdown") || acceptHeader.includes("application/json")) &&
    !/Mozilla\/5\.0/i.test(ua)
  ) {
    return { isAgent: true, agentCategory: "dev_http_client", agentName: "programmatic-accept" };
  }

  return { isAgent: false, agentCategory: "browser", agentName: "browser" };
}

let warnedMissingServerKey = false;

export async function captureServerEvent(
  eventName: string,
  distinctId: string,
  properties: Record<string, string | number | boolean | null | undefined>
): Promise<void> {
  const posthogKey =
    process.env.POSTHOG_KEY || process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!posthogKey) {
    if (process.env.NODE_ENV !== "production" && !warnedMissingServerKey) {
      warnedMissingServerKey = true;
      console.warn(
        "NEXT_PUBLIC_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_KEY is configured"
      );
    }
    return;
  }

  const posthogRegion =
    process.env.NEXT_PUBLIC_POSTHOG_REGION === "us" ? "us" : "eu";

  const cleanProps: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined) continue;
    cleanProps[key] =
      typeof value === "string" && value.length > 255
        ? `${value.slice(0, 252)}...`
        : value;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`https://${posthogRegion}.i.posthog.com/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        api_key: posthogKey,
        event: eventName,
        distinct_id: distinctId,
        properties: {
          ...cleanProps,
          $process_person_profile: false,
        },
      }),
    });

    if (!response.ok) {
      console.warn(`PostHog ingestion failed: HTTP ${response.status}`);
    }
  } catch {
    // Non-blocking telemetry: ignore transient network errors and timeouts
  } finally {
    clearTimeout(timeout);
  }
}

export async function captureRegistryApiFetch(
  headers: Headers,
  meta: {
    endpoint: string;
    status: number;
    block?: string;
    itemCount?: number;
  }
): Promise<void> {
  const classification = classifyAgentRequest(
    headers.get("user-agent"),
    headers.get("accept")
  );

  await captureServerEvent("registry_api_fetch", crypto.randomUUID(), {
    endpoint: meta.endpoint,
    status: meta.status,
    block: meta.block,
    itemCount: meta.itemCount,
    isAgent: classification.isAgent,
    agentCategory: classification.agentCategory,
    agentName: classification.agentName,
    $lib: "rnblocks-api",
  });
}
