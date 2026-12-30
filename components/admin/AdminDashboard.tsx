"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { AdminBlocksPanel } from "@/components/admin/AdminBlocksPanel";
import { AdminPricingEditor } from "@/components/admin/AdminPricingEditor";
import { Logo } from "@/components/site/Logo";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplet,
  LogOut,
  MapPin,
  Phone,
  Plug,
  Spinner,
  TrendingUp,
  User,
  Wallet,
  WhatsApp,
} from "@/components/ui/Icons";
import {
  formatIndianPhone,
  formatRupees,
  STATUS_META,
  vehicleTypeLabel,
} from "@/lib/config";
import {
  addDaysISO,
  formatDateLong,
  formatRelativeDate,
  formatSlotLabel,
} from "@/lib/dates";
import type {
  AdminDashboardData,
  AdminUser,
  BookingRecord,
  BookingStatus,
} from "@/lib/types";
import { buildMapsUrl, buildOperatorWhatsAppUrl } from "@/lib/whatsapp";

interface AdminDashboardProps {
  user: AdminUser;
  data: AdminDashboardData;
}

const STATUS_ACTIONS: Array<{ status: BookingStatus; label: string }> = [
  { status: "confirmed", label: "Confirmed" },
  { status: "on_the_way", label: "On the Way" },
  { status: "completed", label: "Completed" },
  { status: "cancelled", label: "Cancelled" },
];

const STATUS_PILL: Record<BookingStatus, string> = {
  confirmed: "border-ink bg-ink text-white",
  on_the_way: "border-f1 bg-f1 text-white",
  completed: "border-f1/30 bg-[#FFF5F5] text-f1",
  cancelled: "border-line bg-smoke text-muted",
};

const STATUS_BUTTON_ACTIVE: Record<BookingStatus, string> = {
  confirmed: "border-ink bg-ink text-white",
  on_the_way: "border-f1 bg-f1 text-white",
  completed: "border-ink bg-ink text-white",
  cancelled: "border-f1 bg-f1 text-white",
};

export function AdminDashboard({ user, data }: AdminDashboardProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [loggingOut, setLoggingOut] = useState(false);

  const { date, today, bookings, blocks, earnings, catalog } = data;

  function goToDate(next: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next)) return;
    startTransition(() => {
      router.push(next === today ? "/admin" : `/admin?date=${next}`);
    });
  }

  async function updateStatus(id: string, status: BookingStatus) {
    if (busyId) return;
    setBusyId(id);
    setRowErrors((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.status === 401) {
        router.replace("/admin-login");
        return;
      }
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        setRowErrors((current) => ({
          ...current,
          [id]: payload?.error?.message ?? "Could not update the status. Try again.",
        }));
        return;
      }
      router.refresh();
    } catch {
      setRowErrors((current) => ({
        ...current,
        [id]: "Network problem. Check your connection and try again.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // Clear the cookie is best-effort; still send the operator to login.
    }
    router.replace("/admin-login");
    router.refresh();
  }

  const completedCount = bookings.filter((b) => b.status === "completed").length;
  const activeCount = bookings.filter(
    (b) => b.status === "confirmed" || b.status === "on_the_way",
  ).length;

  return (
    <div className="min-h-screen bg-smoke text-ink">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-t-[3px] border-t-f1 border-b border-b-white/10 bg-ink text-white">
        <div className="wrap flex h-[64px] items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo compact />
            <span className="hidden h-6 w-px bg-white/15 sm:block" aria-hidden="true" />
            <span className="hidden font-display text-[17px] font-bold uppercase tracking-[0.1em] text-white/75 sm:block">
              Operator console
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-2 text-[13px] text-white/55 md:inline-flex">
              <User size={15} className="text-f1" />
              {user.name}
            </span>
            <Link
              href="/"
              className="inline-flex min-h-[38px] items-center gap-1.5 border border-white/20 px-3 text-[13px] font-semibold text-white/80 transition-colors hover:border-white hover:text-white"
            >
              View site
              <ArrowRight size={14} />
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              disabled={loggingOut}
              className="inline-flex min-h-[38px] items-center gap-1.5 border border-white/20 px-3 text-[13px] font-semibold text-white/80 transition-colors hover:border-f1 hover:bg-f1 hover:text-white disabled:opacity-50"
            >
              {loggingOut ? <Spinner size={14} /> : <LogOut size={15} />}
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="wrap py-6 sm:py-8">
        {/* Title */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-f1">Today&apos;s pit wall</p>
            <h1 className="display-xl mt-2 text-[clamp(2.2rem,5vw,3.2rem)]">
              Dashboard
            </h1>
          </div>
          <p className="text-sm text-muted">
            {formatDateLong(today)} · {activeCount} active · {completedCount} completed
          </p>
        </div>

        {/* Earnings */}
        <section aria-label="Earnings summary" className="mt-5 grid gap-3 sm:grid-cols-3">
          <EarningCard
            label="Today"
            amount={earnings.today.amount}
            count={earnings.today.count}
            highlight
          />
          <EarningCard
            label="This week"
            amount={earnings.week.amount}
            count={earnings.week.count}
          />
          <EarningCard
            label="This month"
            amount={earnings.month.amount}
            count={earnings.month.count}
          />
        </section>
        <p className="mt-2 flex items-start gap-1.5 text-[12.5px] text-muted">
          <TrendingUp size={14} className="mt-0.5 shrink-0 text-f1" />
          Earnings count completed washes only, by the wash date. Mark a wash as
          Completed to add it here.
        </p>

        <div className="mt-7 grid gap-6 lg:grid-cols-12">
          {/* Schedule */}
          <section className="lg:col-span-8" aria-label="Daily schedule">
            <div className="border border-line bg-white">
              <div className="h-1 bg-f1" aria-hidden="true" />
              <div className="p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center bg-ink text-white">
                      <Calendar size={18} />
                    </span>
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                        Daily schedule
                      </p>
                      <h2 className="font-display text-[1.7rem] font-extrabold uppercase leading-none tracking-[0.015em]">
                        {formatRelativeDate(date, today)}
                        <span className="ml-2 text-[15px] font-semibold normal-case tracking-normal text-muted">
                          {date}
                        </span>
                      </h2>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => goToDate(addDaysISO(date, -1))}
                      aria-label="Previous day"
                      className="grid h-[42px] w-[42px] place-items-center border border-line bg-white text-ink transition-colors hover:border-ink"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <input
                      type="date"
                      value={date}
                      onChange={(event) => goToDate(event.target.value)}
                      aria-label="Pick a date"
                      className="field !min-h-[42px] !w-auto !py-1.5 font-mono text-[14px]"
                    />
                    <button
                      type="button"
                      onClick={() => goToDate(addDaysISO(date, 1))}
                      aria-label="Next day"
                      className="grid h-[42px] w-[42px] place-items-center border border-line bg-white text-ink transition-colors hover:border-ink"
                    >
                      <ChevronRight size={18} />
                    </button>
                    {date !== today && (
                      <button
                        type="button"
                        onClick={() => goToDate(today)}
                        className="btn btn-outline-dark btn-sm"
                      >
                        Today
                      </button>
                    )}
                    {pending && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                        <Spinner size={14} className="text-f1" />
                        Loading…
                      </span>
                    )}
                  </div>
                </div>

                {bookings.length === 0 ? (
                  <div className="mt-6 border border-dashed border-line bg-smoke/60 p-8 text-center">
                    <p className="font-display text-[1.7rem] font-extrabold uppercase leading-none">
                      No bookings on this day.
                    </p>
                    <p className="mt-2 text-sm text-muted">
                      When a customer books, they show up here in time order with Call,
                      WhatsApp and Maps buttons.
                    </p>
                    <Link href="/book" className="btn btn-outline-dark btn-sm mt-5">
                      Open booking page
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                ) : (
                  <ul className="mt-5 space-y-4" aria-live="polite">
                    {bookings.map((booking) => (
                      <li key={booking.id}>
                        <BookingCard
                          booking={booking}
                          busy={busyId === booking.id}
                          error={rowErrors[booking.id]}
                          onStatus={(status) => void updateStatus(booking.id, status)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          {/* Blocks */}
          <div className="lg:col-span-4">
            <AdminBlocksPanel blocks={blocks} selectedDate={date} today={today} />
          </div>
        </div>

        {/* Pricing */}
        <div className="mt-6">
          <AdminPricingEditor catalog={catalog} />
        </div>
      </main>
    </div>
  );
}

function EarningCard({
  label,
  amount,
  count,
  highlight = false,
}: {
  label: string;
  amount: number;
  count: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden border p-5 ${
        highlight ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"
      }`}
    >
      <span
        className={`absolute inset-x-0 top-0 h-1 ${highlight ? "bg-f1" : "bg-line"}`}
        aria-hidden="true"
      />
      <div className="flex items-center justify-between gap-3">
        <p
          className={`font-display text-[15px] font-bold uppercase tracking-[0.12em] ${
            highlight ? "text-white/65" : "text-muted"
          }`}
        >
          {label}
        </p>
        <Wallet size={18} className={highlight ? "text-f1-bright" : "text-f1"} />
      </div>
      <p className="mt-2 font-display text-[2.7rem] font-black leading-none tracking-[0.01em]">
        {formatRupees(amount)}
      </p>
      <p
        className={`mt-1.5 text-[13px] font-medium ${
          highlight ? "text-white/55" : "text-muted"
        }`}
      >
        {count} completed wash{count === 1 ? "" : "es"}
      </p>
    </div>
  );
}

function BookingCard({
  booking,
  busy,
  error,
  onStatus,
}: {
  booking: BookingRecord;
  busy: boolean;
  error?: string;
  onStatus: (status: BookingStatus) => void;
}) {
  const statusMeta = STATUS_META[booking.status];
  const waUrl = buildOperatorWhatsAppUrl({
    phone: booking.phone,
    customerName: booking.customerName,
    bookingRef: booking.bookingRef,
    bookingDate: booking.bookingDate,
    slotTime: booking.slotTime,
    status: booking.status,
  });
  const mapsUrl = buildMapsUrl(booking.address);

  return (
    <article className="border border-line">
      {/* Head */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-smoke/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="bg-ink px-2.5 py-1.5 font-display text-[1.35rem] font-black leading-none tracking-[0.03em] text-white">
            {formatSlotLabel(booking.slotTime)}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-display text-[13px] font-bold uppercase tracking-[0.08em] ${STATUS_PILL[booking.status]}`}
          >
            {statusMeta.label}
          </span>
          <span className="font-mono text-[11px] font-semibold tracking-[0.04em] text-muted">
            {booking.bookingRef}
          </span>
        </div>
        <p className="font-display text-[1.8rem] font-black leading-none">
          {formatRupees(booking.totalAmount)}
        </p>
      </div>

      {/* Details */}
      <div className="grid gap-x-5 gap-y-3 px-4 py-4 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            Customer
          </p>
          <p className="mt-1 flex items-center gap-2 text-[15px] font-semibold leading-snug">
            <User size={15} className="shrink-0 text-f1" />
            {booking.customerName}
          </p>
          <p className="mt-0.5 pl-[23px] font-mono text-[13px] text-muted">
            {formatIndianPhone(booking.phone)}
          </p>
        </div>

        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            Vehicle
          </p>
          <p className="mt-1 text-[15px] font-semibold leading-snug">
            {vehicleTypeLabel(booking.vehicleType)} ·{" "}
            <span className="font-mono">{booking.vehicleNumber}</span>
          </p>
          <p className="mt-0.5 text-[13px] text-muted">
            {booking.packageName}
            {booking.addons.length > 0 && (
              <> + {booking.addons.map((a) => a.name).join(", ")}</>
            )}
          </p>
        </div>

        <div className="min-w-0 sm:col-span-2">
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
            Service address
          </p>
          <p className="mt-1 flex items-start gap-2 text-[15px] leading-snug">
            <MapPin size={15} className="mt-0.5 shrink-0 text-f1" />
            <span className="break-words">{booking.address}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:col-span-2">
          <span
            className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[12px] font-semibold ${
              booking.hasWaterTap
                ? "border-f1/30 bg-[#FFF5F5] text-ink"
                : "border-line bg-smoke text-muted"
            }`}
          >
            <Droplet size={13} className={booking.hasWaterTap ? "text-f1" : ""} />
            Water tap: {booking.hasWaterTap ? "Yes" : "No"}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[12px] font-semibold ${
              booking.hasPowerSocket
                ? "border-f1/30 bg-[#FFF5F5] text-ink"
                : "border-line bg-smoke text-muted"
            }`}
          >
            <Plug size={13} className={booking.hasPowerSocket ? "text-f1" : ""} />
            Power socket: {booking.hasPowerSocket ? "Yes" : "No"}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
            <Clock size={13} className="text-f1" />
            {booking.durationMinutes} min wash ·{" "}
            {booking.paymentMethod === "upi" ? "UPI after wash" : "Cash after wash"}
          </span>
        </div>
      </div>

      {/* Contact actions */}
      <div className="grid grid-cols-3 gap-px border-t border-line bg-line">
        <a
          href={`tel:+91${booking.phone.replace(/\D/g, "").slice(-10)}`}
          className="flex min-h-[48px] items-center justify-center gap-2 bg-white text-[13px] font-bold uppercase tracking-[0.04em] text-ink transition-colors hover:bg-ink hover:text-white"
        >
          <Phone size={16} className="text-f1" />
          Call
        </a>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[48px] items-center justify-center gap-2 bg-white text-[13px] font-bold uppercase tracking-[0.04em] text-ink transition-colors hover:bg-ink hover:text-white"
        >
          <WhatsApp size={16} className="text-f1" />
          WhatsApp
        </a>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[48px] items-center justify-center gap-2 bg-white text-[13px] font-bold uppercase tracking-[0.04em] text-ink transition-colors hover:bg-ink hover:text-white"
        >
          <MapPin size={16} className="text-f1" />
          Maps
        </a>
      </div>

      {/* Status updater */}
      <div className="border-t border-line px-4 py-3">
        <p className="field-label !mb-2">Update status</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Booking status">
          {STATUS_ACTIONS.map((action) => {
            const active = booking.status === action.status;
            return (
              <button
                key={action.status}
                type="button"
                disabled={active || busy}
                aria-pressed={active}
                onClick={() => onStatus(action.status)}
                className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 border px-2 font-display text-[15px] font-bold uppercase leading-none tracking-[0.05em] transition-colors ${
                  active
                    ? STATUS_BUTTON_ACTIVE[action.status]
                    : "border-line bg-white text-ink hover:border-ink disabled:opacity-50"
                }`}
              >
                {busy && !active ? null : active ? (
                  <CheckCircle size={15} />
                ) : action.status === "cancelled" ? null : null}
                {action.label}
              </button>
            );
          })}
        </div>
        {busy && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
            <Spinner size={13} className="text-f1" />
            Saving status…
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 flex items-start gap-1.5 text-[12.5px] font-medium text-f1">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
