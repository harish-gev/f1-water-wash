"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Search,
  Spinner,
  Wallet,
  WhatsApp,
} from "@/components/ui/Icons";
import { BUSINESS, formatRupees, vehicleTypeLabel } from "@/lib/config";
import { STATUS_META } from "@/lib/config";
import { formatSlotDate } from "@/lib/dates";
import type { BookingStatus, PublicBookingSummary } from "@/lib/types";
import { trackSchema } from "@/lib/validation";

interface TrackLookupProps {
  initialQuery?: string;
}

const STEPS: Array<{ status: BookingStatus; label: string; copy: string }> = [
  {
    status: "confirmed",
    label: "Confirmed",
    copy: "Your slot is locked and the travel buffer is reserved.",
  },
  {
    status: "on_the_way",
    label: "On the Way",
    copy: "The operator has started towards your address.",
  },
  {
    status: "completed",
    label: "Completed",
    copy: "Wash finished. Pay via UPI or cash.",
  },
];

const STATUS_STYLE: Record<BookingStatus, string> = {
  confirmed: "border-ink bg-ink text-white",
  on_the_way: "border-f1 bg-f1 text-white",
  completed: "border-f1/30 bg-[#FFF5F5] text-f1",
  cancelled: "border-line bg-smoke text-muted",
};

function statusRank(status: BookingStatus): number {
  if (status === "on_the_way") return 1;
  if (status === "completed") return 2;
  return 0;
}

export function TrackLookup({ initialQuery = "" }: TrackLookupProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<PublicBookingSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [lastQuery, setLastQuery] = useState("");
  const autoRan = useRef(false);

  const search = useCallback(async (raw: string) => {
    const parsed = trackSchema.safeParse({ query: raw });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Enter your booking ID or mobile number.");
      setError(null);
      setResults(null);
      return;
    }
    setFieldError(null);
    setError(null);
    setLoading(true);
    setLastQuery(parsed.data.query);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: parsed.data.query }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(payload?.error?.message ?? "Could not check your booking right now.");
      }
      setResults((payload?.results ?? []) as PublicBookingSummary[]);
    } catch (err) {
      setResults(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not check your booking right now. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoRan.current || !initialQuery) return;
    autoRan.current = true;
    void search(initialQuery);
  }, [initialQuery, search]);

  return (
    <section className="bg-smoke py-9 sm:py-14">
      <div className="wrap">
        <div className="mx-auto max-w-2xl">
          <div className="border border-line bg-white">
            <div className="h-1 bg-f1" aria-hidden="true" />
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void search(query);
              }}
              className="p-5 sm:p-7"
            >
              <label htmlFor="trackQuery" className="field-label">
                Booking ID or mobile number
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="trackQuery"
                  name="query"
                  type="text"
                  autoComplete="off"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setFieldError(null);
                  }}
                  placeholder="e.g. F1-2026-0001 or 9876543210"
                  aria-invalid={Boolean(fieldError)}
                  className="field flex-1 font-mono"
                />
                <button type="submit" disabled={loading} className="btn btn-primary sm:px-7">
                  {loading ? <Spinner size={17} /> : <Search size={17} />}
                  {loading ? "Checking…" : "Check status"}
                </button>
              </div>
              {fieldError && (
                <p className="mt-2 flex items-start gap-1.5 text-[13px] font-medium text-f1">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  {fieldError}
                </p>
              )}
              <p className="mt-3 text-[13px] leading-relaxed text-muted">
                Use the reference from your confirmation screen (like F1-2026-0001) or the
                10-digit mobile number you booked with. We show your latest 5 bookings.
              </p>
            </form>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 border border-f1/30 bg-[#FFF5F5] px-4 py-3 text-sm text-f1"
            >
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>
                {error}{" "}
                <button
                  type="button"
                  onClick={() => void search(lastQuery || query)}
                  className="font-semibold underline underline-offset-2"
                >
                  Try again
                </button>
              </span>
            </div>
          )}

          {loading && results === null && !error && (
            <div className="mt-5 space-y-4" aria-live="polite">
              <div className="skeleton h-44 border border-line" />
            </div>
          )}

          {results !== null && results.length === 0 && (
            <div className="mt-5 border border-line bg-white p-7 text-center">
              <p className="font-display text-[1.9rem] font-extrabold uppercase leading-none">
                No booking found.
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-muted">
                Check the booking ID or mobile number and try again. If you booked on
                WhatsApp instead, message us and we will look it up.
              </p>
              <Link href="/book" className="btn btn-primary mt-5">
                Book a wash
                <ArrowRight size={17} />
              </Link>
            </div>
          )}

          {results !== null && results.length > 0 && (
            <div className="mt-5 space-y-4" aria-live="polite">
              <p className="text-sm text-muted">
                {results.length} booking{results.length > 1 ? "s" : ""} found for{" "}
                <span className="font-mono font-semibold text-ink">
                  {lastQuery.toUpperCase()}
                </span>
                .
              </p>
              {results.map((booking) => {
                const meta = STATUS_META[booking.status];
                const rank = statusRank(booking.status);
                const cancelled = booking.status === "cancelled";
                return (
                  <article key={booking.bookingRef} className="border border-line bg-white">
                    <div className="h-1 bg-f1" aria-hidden="true" />
                    <div className="p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                            Booking reference
                          </p>
                          <p className="mt-1 font-mono text-[1.6rem] font-semibold leading-none tracking-[-0.01em]">
                            {booking.bookingRef}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-display text-[14px] font-bold uppercase tracking-[0.08em] ${STATUS_STYLE[booking.status]}`}
                        >
                          <Clock size={15} />
                          {meta.label}
                        </span>
                      </div>

                      <p className="mt-3 text-sm text-muted">
                        Hi {booking.firstName}, here is the latest update on your{" "}
                        <strong className="font-semibold text-ink">
                          {vehicleTypeLabel(booking.vehicleType)}
                        </strong>{" "}
                        wash.
                      </p>

                      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-4 text-sm">
                        <div>
                          <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                            Slot
                          </dt>
                          <dd className="mt-1 flex items-start gap-2 font-medium leading-snug">
                            <Calendar size={15} className="mt-0.5 shrink-0 text-f1" />
                            {formatSlotDate(booking.bookingDate, booking.slotTime)}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                            Package
                          </dt>
                          <dd className="mt-1 font-medium leading-snug">
                            {booking.packageName}
                            {booking.addons.length > 0 && (
                              <span className="mt-0.5 block text-[12.5px] font-normal text-muted">
                                + {booking.addons.join(", ")}
                              </span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                            Total
                          </dt>
                          <dd className="mt-1 flex items-center gap-2 font-display text-[1.7rem] font-black leading-none">
                            <Wallet size={17} className="text-f1" />
                            {formatRupees(booking.totalAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                            Payment
                          </dt>
                          <dd className="mt-1 font-medium leading-snug">
                            {booking.paymentMethod === "upi"
                              ? "UPI after wash"
                              : "Cash after wash"}
                            <span className="mt-0.5 block text-[12.5px] font-normal text-muted">
                              {booking.status === "completed"
                                ? "Wash complete"
                                : "No prepayment needed"}
                            </span>
                          </dd>
                        </div>
                      </dl>

                      {cancelled ? (
                        <div className="mt-5 flex items-start gap-2.5 border border-f1/30 bg-[#FFF5F5] px-4 py-3 text-sm text-f1">
                          <AlertCircle size={17} className="mt-0.5 shrink-0" />
                          This booking was cancelled. Book a new slot or message us on
                          WhatsApp to reschedule.
                        </div>
                      ) : (
                        <ol className="mt-5 grid gap-2 sm:grid-cols-3">
                          {STEPS.map((item, index) => {
                            const reached = rank >= index;
                            const current = rank === index;
                            return (
                              <li
                                key={item.status}
                                className={`border p-3.5 ${
                                  current
                                    ? "border-f1 bg-[#FFF6F6]"
                                    : reached
                                      ? "border-line bg-white"
                                      : "border-line bg-smoke/60"
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`grid h-6 w-6 shrink-0 place-items-center font-display text-[14px] font-black leading-none ${
                                      reached ? "bg-f1 text-white" : "bg-line text-muted"
                                    }`}
                                  >
                                    {reached ? <Check size={13} strokeWidth={2.8} /> : index + 1}
                                  </span>
                                  <span
                                    className={`font-display text-[1.05rem] font-bold uppercase leading-none tracking-[0.04em] ${
                                      reached ? "text-ink" : "text-muted"
                                    }`}
                                  >
                                    {item.label}
                                  </span>
                                </div>
                                <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
                                  {item.copy}
                                </p>
                              </li>
                            );
                          })}
                        </ol>
                      )}

                      <div className="mt-5 flex flex-col gap-2.5 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-[13px] text-muted">
                          Need to change this booking? Message us with your reference.
                        </p>
                        <a
                          href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(
                            `Hi F1 Car Wash, regarding booking ${booking.bookingRef}:`,
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline-dark btn-sm shrink-0"
                        >
                          <WhatsApp size={15} />
                          WhatsApp us
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <p className="mt-6 text-center text-sm text-muted">
            Need a new wash?{" "}
            <Link
              href="/book"
              className="font-semibold text-ink underline decoration-f1 decoration-2 underline-offset-2"
            >
              Book a slot
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
