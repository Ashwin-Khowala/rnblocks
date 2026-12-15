import { NextResponse } from "next/server";
import { captureServerEvent } from "@/lib/posthog-server";

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { event, block, type, version, status, callerType, callerTool } = data ?? {};

    const eventName =
      typeof event === "string" && event.trim().length > 0
        ? event.trim().slice(0, 64)
        : "cli_add_block";

    const properties = {
      block: typeof block === "string" && block.trim() ? block.trim().slice(0, 120) : "unknown",
      type: typeof type === "string" && type.trim() ? type.trim().slice(0, 40) : "unknown",
      cliVersion: typeof version === "string" && version.trim() ? version.trim().slice(0, 32) : "unknown",
      status: typeof status === "string" && status.trim() ? status.trim().slice(0, 32) : "ok",
      callerType: typeof callerType === "string" && callerType.trim() ? callerType.trim().slice(0, 32) : "unknown",
      callerTool: typeof callerTool === "string" && callerTool.trim() ? callerTool.trim().slice(0, 32) : "unknown",
    };

    await captureServerEvent(
      eventName,
      `cli:${properties.callerTool}`,
      {
        ...properties,
        $lib: "@rnblocks/cli",
      }
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
