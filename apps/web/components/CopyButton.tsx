"use client";

import React, { useState } from "react";
import { CopyIcon, CheckIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import { trackError, trackEvent } from "@/lib/analytics";

export interface CopyEventMeta {
  block?: string;
  action?: "cli_command" | "deps_command" | "source_file" | "usage_snippet" | "import_statement" | "share_url" | "blog_snippet" | "contribute_command" | string;
  file?: string;
  source?: string;
  packageManager?: string;
}

interface CopyButtonProps {
  text: string;
  className?: string;
  label?: string;
  /** When true (default), hides text label on mobile screens */
  collapseOnMobile?: boolean;
  /** Structured metadata attached to Vercel Analytics `copy_code` events */
  eventMeta?: CopyEventMeta;
}

function fallbackCopyText(value: string): boolean {
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

export function CopyButton({
  text,
  className,
  label,
  collapseOnMobile = true,
  eventMeta,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    let copiedOk = false;
    let errorMessage = "";

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copiedOk = true;
      } else {
        copiedOk = fallbackCopyText(text);
      }
    } catch (err) {
      copiedOk = fallbackCopyText(text);
      if (!copiedOk) {
        errorMessage = err instanceof Error ? err.message : "Clipboard write failed";
      }
    }

    if (!copiedOk) {
      trackError("clipboard_error", {
        block: eventMeta?.block || "none",
        source: eventMeta?.source || "copy_button",
        message: errorMessage || "Clipboard unavailable",
      });
      return;
    }

    setCopied(true);
    const isCodeBody =
      eventMeta?.action === "source_file" ||
      eventMeta?.action === "usage_snippet" ||
      text.length > 140;

    trackEvent("copy_code", {
      block: eventMeta?.block,
      action: eventMeta?.action || "copy",
      file: eventMeta?.file,
      source: eventMeta?.source,
      packageManager: eventMeta?.packageManager,
      label: label || "copy",
      command: isCodeBody ? undefined : text.slice(0, 120),
    });

    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 px-2 py-1 sm:px-2.5 sm:py-1 rounded-md sm:rounded-lg text-xs font-mono sm:font-medium bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[#9ca3af] hover:text-white hover:border-white/20 transition-all cursor-pointer select-none shrink-0",
        copied && "border-[#32c798]/40 text-[#32c798] bg-[#32c798]/10",
        className
      )}
      title="Copy to clipboard"
      aria-label="Copy to clipboard"
    >
      {copied ? (
        <>
          <CheckIcon size={13} className="shrink-0 text-[#32c798]" />
          {label && (
            <span
              className={cn(
                "text-[#32c798] truncate text-[11px] sm:text-xs",
                collapseOnMobile && "hidden sm:inline"
              )}
            >
              {label === "Copy" ? "Copied!" : label}
            </span>
          )}
        </>
      ) : (
        <>
          <CopyIcon size={13} className="shrink-0" />
          {label && (
            <span
              className={cn(
                "truncate text-[11px] sm:text-xs",
                collapseOnMobile && "hidden sm:inline"
              )}
            >
              {label}
            </span>
          )}
        </>
      )}
    </button>
  );
}
