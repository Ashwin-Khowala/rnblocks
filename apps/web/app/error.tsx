"use client";

import { useEffect } from "react";
import Link from "next/link";
import { trackError } from "@/lib/analytics";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    trackError("app_error", {
      message: error?.message || "Unknown application error",
      digest: error?.digest || "none",
      path: typeof window !== "undefined" ? window.location.pathname : "/",
    });
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-20 font-mono">
      <div className="max-w-md w-full bg-[#0b1012] border border-[#263238] rounded-[8px] p-6 text-center space-y-4">
        <div className="text-xs font-bold text-[#ef4444]">
          // SYSTEM.FAULT // UNEXPECTED_ERROR
        </div>
        <h1 className="text-xl font-bold text-[#f3f6f5] font-sans">
          Something went wrong rendering this page
        </h1>
        <p className="text-xs text-[#929da4] font-sans leading-relaxed">
          {error?.message || "An unexpected client error occurred."}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-primary px-4 py-2 rounded-[6px] text-xs font-mono font-bold cursor-pointer"
          >
            RETRY
          </button>
          <Link
            href="/blocks"
            className="btn-secondary px-4 py-2 rounded-[6px] text-xs font-mono"
          >
            BROWSE BLOCKS
          </Link>
        </div>
      </div>
    </div>
  );
}
