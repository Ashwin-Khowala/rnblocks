import { after, NextRequest, NextResponse } from "next/server";
import { REGISTRY_DATA } from "@/data/registry-data";
import { captureRegistryApiFetch } from "@/lib/posthog-server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const item = REGISTRY_DATA.find((b) => b.slug === slug);

    after(async () => {
      await captureRegistryApiFetch(request.headers, {
        endpoint: "/api/registry/[slug]",
        block: slug,
        status: item ? 200 : 404,
      });
    });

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
