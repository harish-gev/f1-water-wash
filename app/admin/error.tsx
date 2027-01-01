"use client";

import { useEffect } from "react";
import Link from "next/link";

import { AlertCircle, ArrowRight } from "@/components/ui/Icons";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin] dashboard error:", error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-carbon-grid px-5 text-white">
      <div className="w-full max-w-lg border border-white/12 bg-ink p-7 shadow-[0_28px_70px_rgba(0,0,0,0.45)] sm:p-9">
        <span className="grid h-12 w-12 place-items-center bg-f1 text-white">
          <AlertCircle size={24} />
        </span>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-f1-bright">
          Dashboard unavailable
        </p>
        <h1 className="mt-2 font-display text-[2.5rem] font-extrabold uppercase leading-[0.92] tracking-[0.01em]">
          We hit a red flag.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white/60">
          The dashboard couldn&apos;t load its data just now. This is usually temporary —
          try again, or head back to the site. If you use Supabase, double-check your
          environment variables and that the schema has been applied.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={reset} className="btn btn-primary">
            Try again
            <ArrowRight size={17} />
          </button>
          <Link href="/" className="btn btn-outline-light">
            Back to site
          </Link>
        </div>
      </div>
    </main>
  );
}
