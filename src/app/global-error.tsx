"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function GlobalErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="flex min-h-full items-center justify-center bg-[#0a0a0c] px-4 py-12 font-sans text-[#f4f4f6] selection:bg-[#00E5FF]/25 selection:text-[#00E5FF]">
        <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#101016] p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF]">
            <AlertTriangle className="h-6 w-6" />
          </div>

          <h1 className="mt-4 text-xl font-bold tracking-tight text-white">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            We encountered a temporary issue while loading this view.
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-4 py-2.5 text-xs font-semibold text-[#0a0a0c] shadow-[0_0_20px_rgba(0,229,255,0.2)] transition-opacity hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </button>

            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08]"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Back to Workspace</span>
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
