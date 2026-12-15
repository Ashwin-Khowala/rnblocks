import { after, NextRequest, NextResponse } from "next/server";
import { REGISTRY_DATA } from "@/data/registry-data";
import { captureRegistryApiFetch } from "@/lib/posthog-server";

export async function GET(request: NextRequest) {
  try {
    const items = REGISTRY_DATA.map(({ code, ...item }) => item);

    after(async () => {
      await captureRegistryApiFetch(request.headers, {
        endpoint: "/api/registry",
        status: 200,
        itemCount: items.length,
      });
    });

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
