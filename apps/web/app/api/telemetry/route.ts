import { NextResponse } from "next/server";
import { reportValue } from "flags";
import { track } from "@vercel/analytics/server";

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { event, block, type, version, status } = data ?? {};

    const eventName =
      typeof event === "string" && event.trim().length > 0
        ? event.trim().slice(0, 64)
        : "cli_add_block";

    const properties = {
      block: typeof block === "string" && block.trim() ? block.trim().slice(0, 120) : "unknown",
      type: typeof type === "string" && type.trim() ? type.trim().slice(0, 40) : "unknown",
      cliVersion: typeof version === "string" && version.trim() ? version.trim().slice(0, 32) : "unknown",
      status: typeof status === "string" && status.trim() ? status.trim().slice(0, 32) : "ok",
    };

    // Report flag value for runtime observability
    reportValue("cliTelemetryV2", true);

    // Track server event enriched with request headers & feature flags in Vercel Analytics
    await track(eventName, properties, {
      request,
      flags: ["cliTelemetryV2"],
    }).catch(() => {
      // Safe fallback if analytics ingestion is offline or rate-limited
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
