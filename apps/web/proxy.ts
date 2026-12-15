import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { captureServerEvent, classifyAgentRequest } from "@/lib/posthog-server";

/**
 * Observes page & documentation fetches from AI assistants, search agents,
 * crawlers, and CLI/HTTP clients (which do not execute browser JavaScript).
 * Normal browser traffic passes straight through with zero overhead.
 */
export function proxy(request: NextRequest, event: NextFetchEvent) {
  const ua = request.headers.get("user-agent");
  const accept = request.headers.get("accept");
  const classification = classifyAgentRequest(ua, accept);

  if (classification.isAgent) {
    const pathname = request.nextUrl.pathname;
    const blockMatch = pathname.match(/^\/blocks\/([^/]+)$/);
    const docMatch = pathname.match(/^\/docs\/([^/]+)$/);

    const trackingPromise = captureServerEvent(
      "ai_agent_page_fetch",
      `agent:${classification.agentName}`,
      {
        path: pathname,
        block: blockMatch?.[1],
        docSlug: docMatch?.[1],
        agentCategory: classification.agentCategory,
        agentName: classification.agentName,
        $lib: "next-proxy",
      }
    );

    if (typeof event?.waitUntil === "function") {
      event.waitUntil(trackingPromise);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/blocks/:path*", "/docs/:path*", "/blog/:path*"],
};
