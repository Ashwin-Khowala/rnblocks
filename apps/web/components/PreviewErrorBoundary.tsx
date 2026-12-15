"use client";

import React from "react";
import { trackError } from "@/lib/analytics";

interface PreviewErrorBoundaryProps {
  blockSlug: string;
  surface: "card" | "live_preview" | "workbench";
  children: React.ReactNode;
}

interface PreviewErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Isolates React Native Web block preview crashes so a single component error
 * never breaks the entire gallery/docs page, and reports it to Vercel Analytics.
 */
export class PreviewErrorBoundary extends React.Component<
  PreviewErrorBoundaryProps,
  PreviewErrorBoundaryState
> {
  constructor(props: PreviewErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): PreviewErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Component preview failed to render",
    };
  }

  componentDidCatch(error: Error): void {
    trackError("preview_render_error", {
      block: this.props.blockSlug,
      surface: this.props.surface,
      message: error?.message || "Unknown render error",
    });
  }

  componentDidUpdate(prevProps: PreviewErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      prevProps.blockSlug !== this.props.blockSlug
    ) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="w-full p-5 rounded-[8px] border border-[#ef4444]/30 bg-[#101719] text-center font-mono space-y-2">
          <div className="text-[11px] font-bold text-[#ef4444]">
            // PREVIEW_RENDER_FAULT [{this.props.blockSlug.toUpperCase()}]
          </div>
          <p className="text-[11px] text-[#929da4] font-sans">
            The live preview encountered a runtime error in this browser. Source code and CLI install remain available.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: "" })}
            className="px-3 py-1 rounded-[4px] bg-[#0b1012] border border-[#263238] hover:border-[#00f5c8]/40 text-[11px] text-[#f3f6f5] cursor-pointer"
          >
            RETRY PREVIEW
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
