"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle,
  Clock,
  Search,
  Shield,
  Spinner,
  Wallet,
  WhatsApp,
} from "@/components/ui/Icons";
import {
  BUSINESS,
  STATUS_META,
  formatDuration,
  formatIndianPhone,
  formatRupees,
  vehicleTypeLabel,
} from "@/lib/config";
import { formatDateLong, formatSlotLabel } from "@/lib/dates";
import type { BookingStatus, PublicBookingSummary } from "@/lib/types";
import { trackSchema } from "@/lib/validation";
import { VEHICLES } from "@/lib/vehicles";

interface TrackFormProps {
  initialQuery?: string;
}

const STATUS_STYLES: Record<BookingStatus, string> = {
  confirmed: "border-f1/30 bg-[#FFF5F5] text-f1",
  on_the_way: "border-ink bg-ink text-white",
  completed: "border-emerald-700/25 bg-emerald-50 text-emerald-800",
  cancelled: "border-line bg-smoke text-muted",
};

const TIMELINE_STEPS: Array<{
  status: BookingStatus;
  title: string;
  copy: string;
}> = [
  {
    status: "confirmed",
    title: "Slot confirmed",
    copy: "Your wash is locked into the schedule with a 30-minute travel buffer.",
  },
  {
    status: "on_the_way",
    title: "On the way",
    copy: "The operator has left for your address with foam and gear.",
  },
  {
    status: "completed",
    title: "Sparkling clean",
    copy: "Wash finished. Settle the amount via UPI or cash.",
  },
];

function statusRank(status: BookingStatus): number {
  if (status === "confirmed") return 0;
  if (status === "on_the_way") return 1;
  if (status === "completed") return 2;
  return -1;
}

function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-display text-[13px] font-bold uppercase leading-none tracking-[0.09em] ${STATUS_STYLES[status]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === "completed"
            ? "bg-emerald-600"
            : status === "cancelled"
              ? "bg-muted"
              : "bg-f1"
        }`}
        aria-hidden="true"
      />
      {STATUS_META[status].label}
    </span>
  );
}

function TrackResultCard({ booking }: { booking: PublicBookingSummary }) {
  const rank = statusRank(booking.status);
  const isCancelled = booking.status === "cancelled";
  const vehicle = VEHICLES[booking.vehicleType];

  return (
    <article className="overflow-hidden border border-line bg-white">
      <div className="h-1 bg-f1" aria-hidden="true" />
      <div className="flex flex-col gap-4 border-b border-line px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-7 sm:py-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            Booking reference
          </p>
          <h2 className="mt-1.5 break-all font-mono text-[1.55rem] font-semibold leading-none tracking-[-0.02em] text-ink sm:text-[1.85rem]">
            {booking.bookingRef}
          </h2>
          <p className="mt-3 text-sm text-muted">
            Hi {booking.firstName} — here&apos;s the latest on your wash.
          </p>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="grid gap-0 sm:grid-cols-2">
        <div className="border-b border-line px-5 py-4 sm:border-b-0 sm:border-r sm:px-7 sm:py-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center bg-smoke text-f1">
              <Calendar size={19} />
            </span>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                Slot
              </p>
              <p className="mt-1 text-[15px] font-semibold leading-snug">
                {formatDateLong(booking.bookingDate)}
              </p>
              <p className="mt-0.5 text-[13px] text-muted">
                {formatSlotLabel(booking.slotTime)} arrival
              </p>
            </div>
          </div>
        </div>
        <div className="px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center bg-smoke text-f1">
              <Wallet size={19} />
            </span>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                Wash &amp; payment
              </p>
              <p className="mt-1 text-[15px] font-semibold leading-snug">
                {booking.packageName}
              </p>
              <p className="mt-0.5 text-[13px] text-muted">
                {vehicle.label} · {formatRupees(booking.totalAmount)} ·{" "}
                {booking.paymentMethod === "upi" ? "UPI after wash" : "Cash after wash"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {booking.addons.length > 0 && (
        <div className="border-t border-line px-5 py-4 sm:px-7">
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            Add-ons
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {booking.addons.map((addon) => (
              <span
                key={addon}
                className="inline-flex items-center gap-1.5 border border-line bg-smoke px-2.5 py-1 text-[12.5px] font-medium text-ink/80"
              >
                <Check size={12} className="text-f1" />
                {addon}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-line bg-smoke px-5 py-5 sm:px-7 sm:py-6">
        {isCancelled ? (
          <div className="border border-line bg-white p-5">
            <p className="font-display text-[1.5rem] font-extrabold uppercase leading-none tracking-[0.015em]">
              This booking was cancelled.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              No wash is scheduled for this reference. If this was unexpected, message
              us on WhatsApp with your reference and we&apos;ll sort it out.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/book" className="btn btn-primary btn-sm">
                Book a new slot
                <ArrowRight size={15} />
              </Link>
              <a
                href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(
                  `Hi F1 Car Wash, my booking ${booking.bookingRef} shows as cancelled. Can you help?`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-dark btn-sm"
              >
                <WhatsApp size={15} />
                WhatsApp us
              </a>
            </div>
          </div>
        ) : (
          <ol className="grid gap-4 sm:grid-cols-3 sm:gap-3">
            {TIMELINE_STEPS.map((step, index) => {
              const stepRank = statusRank(step.status);
              const done = rank > stepRank;
              const current = rank === stepRank;
              return (
                <li key={step.status} className="relative flex gap-3 sm:block">
                  <div className="flex flex-col items-center sm:flex-row sm:items-center">
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 font-mono text-[11px] font-bold ${
                        done
                          ? "border-f1 bg-f1 text-white"
                          : current
                            ? "border-ink bg-ink text-white"
                            : "border-line bg-white text-muted"
                      }`}
                    >
                      {done ? <Check size={15} strokeWidth={2.8} /> : index + 1}
                    </span>
                    {index < TIMELINE_STEPS.length - 1 && (
                      <span
                        className={`hidden h-[2px] flex-1 sm:mx-2 sm:block ${
                          done ? "bg-f1" : "bg-line"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="pb-1 sm:mt-3 sm:pb-0">
                    <p
                      className={`font-display text-[1.35rem] font-extrabold uppercase leading-none tracking-[0.02em] ${
                        current || done ? "text-ink" : "text-muted"
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                      {step.copy}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </article>
  );
}

export function TrackForm({ initialQuery = "" }: TrackFormProps) {
  const [query, setQuery] = useState(initialQuery);
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<PublicBookingSummary[]>([]);
  const initialLookupDone = useRef(false);

  async function lookup(raw: string) {
    const parsed = trackSchema.safeParse({ query: raw });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Enter a valid booking ID or phone number");
      setFormError("");
      setResults([]);
      setSearched(false);
      return;
    }
    setFieldError("");
    setFormError("");
    setLoading(true);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: parsed.data.query }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        results?: PublicBookingSummary[];
        error?: { message?: string; fields?: Record<string, string> };
      };
      if (!res.ok) {
        setFieldError(data.error?.fields?.query ?? "");
        setFormError(data.error?.message ?? "We couldn't look up that booking. Please try again.");
        setResults([]);
        setSearched(true);
        return;
      }
      setResults(data.results ?? []);
      setSearched(true);
    } catch {
      setFormError("Couldn't reach the lookup service. Check your connection and try again.");
      setResults([]);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialLookupDone.current) return;
    initialLookupDone.current = true;
    if (initialQuery.trim()) void lookup(initialQuery.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  return (
    <section className="bg-smoke py-10 sm:py-14 lg:py-16">
      <div className="wrap">
        <div className="mx-auto max-w-3xl">
          <div className="overflow-hidden border border-line bg-white">
            <div className="h-1 bg-f1" aria-hidden="true" />
            <div className="p-5 sm:p-7 lg:p-8">
              <p className="eyebrow text-f1">Look up a booking</p>
              <h2 className="display-xl mt-3 text-[clamp(2.2rem,5vw,3.3rem)]">
                Where&apos;s my wash?
              </h2>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
                Enter your booking ID (like <span className="font-mono text-[13px] text-ink">F1-2026-0001</span>)
                or the 10-digit mobile number you booked with.
              </p>

              <form
                className="mt-6"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  void lookup(query);
                }}
              >
                <label htmlFor="track-query" className="field-label">
                  Booking ID or mobile number
                </label>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <Search
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="track-query"
                      name="query"
                      type="text"
                      className="field !pl-11"
                      style={{ paddingLeft: "2.75rem" }}
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setFieldError("");
                      }}
                      placeholder="F1-2026-0001 or 98765 43210"
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      maxLength={40}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? "track-query-error" : "track-query-help"}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn btn-primary min-w-[150px] shrink-0"
                  >
                    {loading ? (
                      <>
                        <Spinner size={17} />
                        Checking…
                      </>
                    ) : (
                      <>
                        Track Booking
                        <ArrowRight size={17} />
                      </>
                    )}
                  </button>
                </div>
                {fieldError ? (
                  <p id="track-query-error" className="mt-2 text-[13px] font-medium text-f1">
                    {fieldError}
                  </p>
                ) : (
                  <p id="track-query-help" className="mt-2 text-[12.5px] text-muted">
                    We only show your first name, wash details and status — never your
                    address, phone number or vehicle number.
                  </p>
                )}
              </form>

              {formError && (
                <div
                  role="alert"
                  className="mt-4 border border-f1/30 bg-[#FFF5F5] px-4 py-3 text-sm text-ink"
                >
                  {formError}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-5 text-[12.5px] text-muted">
                <span className="inline-flex items-center gap-2">
                  <Shield size={15} className="text-f1" />
                  Private lookup — no sensitive details shown
                </span>
                <Link
                  href="/book"
                  className="inline-flex items-center gap-1.5 font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-f1"
                >
                  Need a new wash? Book here
                </Link>
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="mt-7" aria-live="polite">
            {loading && !searched ? (
              <div className="space-y-4">
                <div className="skeleton h-44 border border-line bg-white" />
              </div>
            ) : null}

            {searched && !loading && results.length === 0 && !formError && (
              <div className="border border-line bg-white p-7 text-center sm:p-9">
                <span className="mx-auto grid h-12 w-12 place-items-center bg-ink text-white">
                  <Search size={22} />
                </span>
                <h2 className="mt-4 font-display text-[1.8rem] font-extrabold uppercase leading-none tracking-[0.01em]">
                  No booking found
                </h2>
                <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-muted">
                  Double-check your booking ID or mobile number. If you booked on WhatsApp
                  instead of this site, message us and we&apos;ll check the schedule.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Link href="/book" className="btn btn-primary btn-sm">
                    Book a slot
                    <ArrowRight size={15} />
                  </Link>
                  <a
                    href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(
                      "Hi F1 Car Wash, I can't find my booking online. Can you help?",
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline-dark btn-sm"
                  >
                    <WhatsApp size={15} />
                    WhatsApp us
                  </a>
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">
                    {results.length} booking{results.length > 1 ? "s" : ""} found
                    {results.length > 1 ? " — showing the latest" : ""}
                  </p>
                  <p className="text-[12px] text-muted">
                    Updated live from the wash schedule
                  </p>
                </div>
                {results.map((booking) => (
                  <TrackResultCard key={booking.bookingRef} booking={booking} />
                ))}
              </div>
            )}
          </div>

          {/* Help footer */}
          <div className="mt-8 flex flex-col gap-4 border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center bg-f1 text-white">
                <WhatsApp size={20} />
              </span>
              <div>
                <p className="font-display text-[1.35rem] font-extrabold uppercase leading-none tracking-[0.02em]">
                  Need to reschedule or cancel?
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                  Message us on WhatsApp with your booking reference and we&apos;ll help.
                </p>
              </div>
            </div>
            <a
              href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(
                "Hi F1 Car Wash, I need help with an existing booking:",
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-dark btn-sm shrink-0"
            >
              <WhatsApp size={16} />
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
