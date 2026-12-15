import { NextRequest, NextResponse } from "next/server";
import { REGISTRY_DATA } from "@/data/registry-data";
import { captureServerEvent, classifyAgentRequest } from "@/lib/posthog-server";

export async function GET(request: NextRequest) {
  try {
    const items = REGISTRY_DATA.map(({ code, ...item }) => item);

    const ua = request.headers.get("user-agent");
    const accept = request.headers.get("accept");
    const classification = classifyAgentRequest(ua, accept);

    await captureServerEvent(
      "registry_api_fetch",
      classification.isAgent ? `agent:${classification.agentName}` : "api-client",
      {
        endpoint: "/api/registry",
        status: 200,
        itemCount: items.length,
        isAgent: classification.isAgent,
        agentCategory: classification.agentCategory,
        agentName: classification.agentName,
        $lib: "rnblocks-api",
      }
    );

    return NextResponse.json({
      version: "1.0.0",
      generatedAt: new Date().toISOString(),
      items,
    });
  } catch (error) {
    console.error("API registry error:", error);
    return NextResponse.json({ error: "Failed to read registry" }, { status: 500 });
  }
}
