"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackError } from "@/lib/analytics";

/**
 * Captures uncaught browser errors and unhandled promise rejections
 * so silent runtime failures in visitors' browsers appear in Vercel Analytics.
 */
export function ClientTelemetryMonitor() {
  const pathname = usePathname();

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      trackError("client_error", {
        message: event.message || "Uncaught window error",
        source: event.filename ? event.filename.split("/").pop() || "script" : "window",
        line: event.lineno || 0,
        path: pathname || "/",
      });
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === "string"
            ? event.reason
            : "Unhandled promise rejection";

      trackError("client_error", {
        message: reason,
        source: "unhandledrejection",
        path: pathname || "/",
      });
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, [pathname]);

  return null;
}
