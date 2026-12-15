"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { trackEvent } from "@/lib/analytics";

export default function NotFound() {
  const pathname = usePathname();

  useEffect(() => {
    trackEvent("page_not_found", {
      path: pathname || "/",
    });
  }, [pathname]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-20 font-mono">
      <div className="max-w-md w-full bg-[#0b1012] border border-[#263238] rounded-[8px] p-6 text-center space-y-4">
        <div className="text-xs font-bold text-[#ef4444]">
          // ERROR: 404_ROUTE_NOT_FOUND
        </div>
        <h1 className="text-xl font-bold text-[#f3f6f5] font-sans">
          Page not found
        </h1>
        <p className="text-xs text-[#929da4] font-sans leading-relaxed">
          The requested path <span className="text-[#f3f6f5] font-mono">{pathname || "/"}</span> does not exist in the RNBlocks registry.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/blocks"
            className="btn-primary px-4 py-2 rounded-[6px] text-xs font-mono font-bold"
          >
            EXPLORE BLOCKS
          </Link>
          <Link
            href="/docs"
            className="btn-secondary px-4 py-2 rounded-[6px] text-xs font-mono"
          >
            READ DOCS
          </Link>
        </div>
      </div>
    </div>
  );
}
