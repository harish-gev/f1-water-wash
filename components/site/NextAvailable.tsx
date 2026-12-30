"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

import { ArrowRight } from "@/components/ui/Icons";
import type { NextAvailableSlot } from "@/lib/types";

interface NextAvailableProps {
  initialSlot: NextAvailableSlot | null;
  initialUnavailable?: boolean;
}

export function NextAvailable({ initialSlot, initialUnavailable = false }: NextAvailableProps) {
  const [slot, setSlot] = useState<NextAvailableSlot | null>(initialSlot);
  const [failed, setFailed] = useState(initialUnavailable);
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      const res = await fetch("/api/availability/next?duration=45", { cache: "no-store" });
      if (!res.ok) throw new Error("Unable to load availability");
      const data = (await res.json()) as { slot: NextAvailableSlot | null };
      setSlot(data.slot);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(refresh, 45_000);
    const onFocus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refresh]);

  return (
    <div className="relative overflow-hidden border border-white/15 bg-carbon/85 shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur">
      <div className="absolute inset-y-0 left-0 w-1 bg-f1" aria-hidden="true" />
      <div className="flex flex-col gap-4 py-4 pl-5 pr-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:pl-6 sm:pr-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-f1 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-f1" />
            </span>
            <span className="font-display text-[12px] font-bold uppercase tracking-[0.19em] text-white/70">
              Next available slot
            </span>
            <span className="border border-white/15 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-white/50">
              {refreshing ? "Syncing" : "Live"}
            </span>
          </div>

          {slot ? (
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="font-display text-[30px] font-extrabold leading-none tracking-[0.01em] text-white">
                {slot.slotLabel}
              </span>
              <span className="text-sm font-medium text-white/60">{slot.dateLabel}</span>
            </div>
          ) : (
            <p className="mt-2 text-[15px] font-medium text-white/75">
              {failed
                ? "Live slots are just a tap away on the booking page."
                : "All 14 days are booked out right now."}
            </p>
          )}
        </div>

        {slot ? (
          <Link
            href={`/book?date=${slot.date}&time=${slot.slotTime}`}
            className="btn btn-outline-light btn-sm shrink-0 self-start sm:self-auto"
          >
            Reserve
            <ArrowRight size={15} />
          </Link>
        ) : (
          <Link href="/book" className="btn btn-outline-light btn-sm shrink-0 self-start sm:self-auto">
            View slots
            <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </div>
  );
}
