import { after, NextResponse } from "next/server";
import { captureServerEvent } from "@/lib/posthog-server";

const ALLOWED_CLI_EVENTS = new Set([
  "cli_add",
  "cli_add_not_found",
  "cli_add_skipped",
  "cli_list",
  "cli_add_block",
]);

const ALLOWED_CLI_STATUSES = new Set(["ok", "not_found", "skipped_existing"]);

const ALLOWED_CALLER_TYPES = new Set([
  "agent_env",
  "ci",
  "non_interactive",
  "interactive",
  "unknown",
]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const RATE_LIMIT_MAX_KEYS = 1000;
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-for");
  const clientIp =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";

  const now = Date.now();
  const existing = rateLimitStore.get(clientIp);
  if (!existing || existing.resetAt <= now) {
    if (rateLimitStore.size >= RATE_LIMIT_MAX_KEYS) {
      for (const [key, entry] of rateLimitStore) {
        if (entry.resetAt <= now || rateLimitStore.size >= RATE_LIMIT_MAX_KEYS) {
          rateLimitStore.delete(key);
        }
        if (rateLimitStore.size < RATE_LIMIT_MAX_KEYS) break;
      }
    }
    rateLimitStore.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  existing.count += 1;
  return existing.count > RATE_LIMIT_MAX_REQUESTS;
}

function readBoundedString(value: unknown, maxLen: number, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim().slice(0, maxLen)
    : fallback;
}

export async function POST(request: Request) {
  if (isRateLimited(request)) {
    return NextResponse.json(
      { ok: false, error: "Too many telemetry requests" },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  try {
    const data: unknown = await request.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
    }

    const { event, block, type, version, status, callerType, callerTool, installId } =
      data as Record<string, unknown>;

    const rawEvent =
      event === undefined ? "cli_add_block" : typeof event === "string" ? event.trim() : "";
    if (!ALLOWED_CLI_EVENTS.has(rawEvent)) {
      return NextResponse.json({ ok: false, error: "Unsupported event" }, { status: 400 });
    }

    const rawStatus =
      status === undefined ? "ok" : typeof status === "string" ? status.trim() : "";
    if (!ALLOWED_CLI_STATUSES.has(rawStatus)) {
      return NextResponse.json({ ok: false, error: "Invalid status" }, { status: 400 });
    }

    const rawCallerType =
      callerType === undefined
        ? "unknown"
        : typeof callerType === "string"
          ? callerType.trim()
          : "";
    if (!ALLOWED_CALLER_TYPES.has(rawCallerType)) {
      return NextResponse.json({ ok: false, error: "Invalid callerType" }, { status: 400 });
    }

    const distinctId =
      typeof installId === "string" && UUID_PATTERN.test(installId.trim())
        ? installId.trim()
        : crypto.randomUUID();

    const properties = {
      block: readBoundedString(block, 120, "unknown"),
      type: readBoundedString(type, 40, "unknown"),
      cliVersion: readBoundedString(version, 32, "unknown"),
      status: rawStatus,
      callerType: rawCallerType,
      callerTool: readBoundedString(callerTool, 32, "unknown"),
    };

    after(async () => {
      await captureServerEvent(rawEvent, distinctId, {
        ...properties,
        $lib: "@rnblocks/cli",
      });
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
