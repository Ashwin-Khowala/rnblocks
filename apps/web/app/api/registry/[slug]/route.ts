import { NextRequest, NextResponse } from "next/server";
import { REGISTRY_DATA } from "@/data/registry-data";
import { captureServerEvent, classifyAgentRequest } from "@/lib/posthog-server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const item = REGISTRY_DATA.find((b) => b.slug === slug);

    const ua = request.headers.get("user-agent");
    const accept = request.headers.get("accept");
    const classification = classifyAgentRequest(ua, accept);

    await captureServerEvent(
      "registry_api_fetch",
      classification.isAgent ? `agent:${classification.agentName}` : "api-client",
      {
        endpoint: "/api/registry/[slug]",
        block: slug,
        status: item ? 200 : 404,
        isAgent: classification.isAgent,
        agentCategory: classification.agentCategory,
        agentName: classification.agentName,
        $lib: "rnblocks-api",
      }
    );

    if (!item) {
      return NextResponse.json(
        { error: `Item "${slug}" not found in registry` },
        { status: 404 }
      );
    }

    return NextResponse.json(item);
  } catch (error) {
    console.error("API item error:", error);
    return NextResponse.json({ error: "Failed to fetch item" }, { status: 500 });
  }
}
