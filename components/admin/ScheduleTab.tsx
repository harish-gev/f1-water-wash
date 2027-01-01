"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  ArrowRight,
  Ban,
  BikeIcon,
  Calendar,
  CarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplet,
  MapPin,
  Navigation,
  Phone,
  Plug,
  Spinner,
  User,
  Wallet,
  WhatsApp,
} from "@/components/ui/Icons";
import { StatusBadge } from "@/components/admin/StatusBadge";
import type { Notify } from "@/components/admin/types";
import { formatDuration, formatIndianPhone, formatRupees, vehicleTypeLabel } from "@/lib/config";
import {
  addDaysISO,
  diffDaysISO,
  formatDateMedium,
  formatRelativeDate,
  formatSlotLabel,
  isISODate,
} from "@/lib/dates";
import type { AdminDashboardData, BookingRecord, BookingStatus } from "@/lib/types";
import { VEHICLES, groupForVehicle } from "@/lib/vehicles";
import { buildMapsUrl, buildOperatorWhatsAppUrl } from "@/lib/whatsapp";

interface ScheduleTabProps {
  data: AdminDashboardData;
  notify: Notify;
}

const NEXT_ACTIONS: Record<
  BookingStatus,
  Array<{ status: BookingStatus; label: string; kind: "primary" | "outline" | "danger" }>
> = {
  confirmed: [
    { status: "on_the_way", label: "On the Way", kind: "primary" },
    { status: "completed", label: "Mark Completed", kind: "outline" },
    { status: "cancelled", label: "Cancel", kind: "danger" },
  ],
  on_the_way: [
    { status: "completed", label: "Mark Completed", kind: "primary" },
    { status: "cancelled", label: "Cancel", kind: "danger" },
  ],
  completed: [],
  cancelled: [{ status: "confirmed", label: "Reinstate Booking", kind: "outline" }],
};

const CARD_ACCENT: Record<BookingStatus, string> = {
  confirmed: "bg-f1",
  on_the_way: "bg-ink",
  completed: "bg-emerald-600",
  cancelled: "bg-silver",
};

function telHref(phone: string): string {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return `tel:+91${digits}`;
}

function StatTile({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div
      className={`border p-3.5 ${
        accent ? "border-ink bg-ink text-white" : "border-line bg-white"
      }`}
    >
      <p
        className={`font-mono text-[9.5px] uppercase tracking-[0.16em] ${
          accent ? "text-white/50" : "text-muted"
        }`}
      >
        {label}
      </p>
      <p className="mt-1.5 font-display text-[2.1rem] font-black leading-none">{value}</p>
    </div>
  );
}

function BookingCard({
  booking,
  notify,
}: {
  booking: BookingRecord;
  notify: Notify;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const vehicle = VEHICLES[booking.vehicleType];
  const GroupIcon = groupForVehicle(booking.vehicleType) === "car" ? CarIcon : BikeIcon;
  const waUrl = buildOperatorWhatsAppUrl({
    phone: booking.phone,
    customerName: booking.customerName,
    bookingRef: booking.bookingRef,
    bookingDate: booking.bookingDate,
    slotTime: booking.slotTime,
    status: booking.status,
  });
  const actions = NEXT_ACTIONS[booking.status];

  async function updateStatus(nextStatus: BookingStatus) {
    if (busy) return;
    if (
      nextStatus === "cancelled" &&
      !window.confirm(
        `Cancel booking ${booking.bookingRef} for ${booking.customerName}? The slot will be released for new bookings.`,
      )
    ) {
      return;
    }
    setBusy(nextStatus);
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (res.status === 401) {
        notify("Session expired. Please sign in again.", "error");
        router.replace("/admin-login");
        router.refresh();
        return;
      }
      if (!res.ok) {
        notify(payload.error?.message ?? "Couldn't update the booking status.", "error");
        return;
      }
      notify(
        `${booking.bookingRef} marked ${nextStatus === "on_the_way" ? "On the Way" : nextStatus}.`,
      );
      router.refresh();
    } catch {
      notify("Network error. Booking status was not changed.", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="overflow-hidden border border-line bg-white">
      <div className={`h-1 ${CARD_ACCENT[booking.status]}`} aria-hidden="true" />
      <div className="flex flex-col sm:flex-row">
        {/* Time rail */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line bg-ink px-4 py-3.5 text-white sm:w-[142px] sm:flex-col sm:items-start sm:justify-start sm:border-b-0 sm:border-r sm:border-r-white/10 sm:px-5 sm:py-5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/45">
              Arrival
            </p>
            <p className="mt-1 whitespace-nowrap font-display text-[2rem] font-black leading-none tracking-[0.01em] sm:text-[1.65rem]">
              {formatSlotLabel(booking.slotTime)}
            </p>
          </div>
          <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-white/55 sm:mt-3">
            <Clock size={13} className="text-f1-bright" />
            {formatDuration(booking.durationMinutes)} wash
          </p>
        </div>

        {/* Main */}
        <div className="min-w-0 flex-1 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <h3 className="break-words font-display text-[1.65rem] font-extrabold uppercase leading-none tracking-[0.015em]">
                  {booking.customerName}
                </h3>
                <StatusBadge status={booking.status} size="sm" />
              </div>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-muted">
                <span className="font-semibold text-ink/75">{booking.bookingRef}</span>
                <span aria-hidden="true">·</span>
                <span>{formatIndianPhone(booking.phone)}</span>
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-display text-[2rem] font-black leading-none">
                {formatRupees(booking.totalAmount)}
              </p>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                {booking.paymentMethod === "upi" ? "UPI after wash" : "Cash after wash"}
                {booking.status === "completed" ? " · Paid" : ""}
              </p>
            </div>
          </div>

          {/* Quick contact actions */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <a href={telHref(booking.phone)} className="btn btn-outline-dark btn-sm !px-2">
              <Phone size={15} className="text-f1" />
              Call
            </a>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-dark btn-sm !px-2"
            >
              <WhatsApp size={15} />
              WhatsApp
            </a>
            <a
              href={buildMapsUrl(booking.address)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline-dark btn-sm !px-2"
            >
              <MapPin size={15} className="text-f1" />
              Maps
            </a>
          </div>

          {/* Details */}
          <dl className="mt-4 grid gap-x-5 gap-y-3 border-t border-line pt-4 text-[13px] sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <GroupIcon size={16} className="mt-0.5 shrink-0 text-f1" />
              <div className="min-w-0">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                  Vehicle
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {vehicle.label}
                  <span className="ml-2 rounded-[2px] border border-line bg-smoke px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-[0.04em] text-ink/80">
                    {booking.vehicleNumber}
                  </span>
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Wallet size={16} className="mt-0.5 shrink-0 text-f1" />
              <div className="min-w-0">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                  Wash package
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {booking.packageName}
                  <span className="block text-[12px] font-normal text-muted">
                    {formatRupees(booking.packagePrice)}
                    {booking.addons.length > 0
                      ? ` + ${booking.addons.map((addon) => addon.name).join(", ")}`
                      : " · no add-ons"}
                  </span>
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5 sm:col-span-2">
              <MapPin size={16} className="mt-0.5 shrink-0 text-f1" />
              <div className="min-w-0">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                  Service address
                </dt>
                <dd className="mt-0.5 break-words font-medium leading-snug text-ink/85">
                  {booking.address}
                </dd>
              </div>
            </div>
            <div className="flex items-center gap-4 sm:col-span-2">
              <span
                className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[11.5px] font-medium ${
                  booking.hasWaterTap
                    ? "border-line bg-smoke text-ink/80"
                    : "border-f1/25 bg-[#FFF5F5] text-f1"
                }`}
              >
                <Droplet size={13} />
                Water tap: {booking.hasWaterTap ? "Yes" : "No"}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[11.5px] font-medium ${
                  booking.hasPowerSocket
                    ? "border-line bg-smoke text-ink/80"
                    : "border-line bg-white text-muted"
                }`}
              >
                <Plug size={13} />
                Power socket: {booking.hasPowerSocket ? "Yes" : "No"}
              </span>
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className="ml-auto text-[12px] font-medium text-muted underline decoration-line underline-offset-4 hover:text-ink"
                aria-expanded={expanded}
              >
                {expanded ? "Less" : "More"}
              </button>
            </div>
          </dl>

          {expanded && (
            <div className="mt-3 grid gap-2 border-t border-dashed border-line pt-3 text-[12px] text-muted sm:grid-cols-2">
              <p className="flex items-start gap-2">
                <User size={14} className="mt-0.5 shrink-0 text-f1" />
                Booked{" "}
                {formatDateMedium(booking.createdAt.slice(0, 10))} at{" "}
                {new Intl.DateTimeFormat("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                  timeZone: "Asia/Kolkata",
                }).format(new Date(booking.createdAt))}{" "}
                IST
              </p>
              <p className="flex items-start gap-2">
                <Check size={14} className="mt-0.5 shrink-0 text-f1" />
                Payment status:{" "}
                <span className="font-semibold capitalize text-ink/80">
                  {booking.paymentStatus}
                </span>
              </p>
              {booking.addons.length > 0 && (
                <p className="sm:col-span-2">
                  Add-ons:{" "}
                  {booking.addons
                    .map((addon) => `${addon.name} (${formatRupees(addon.price)})`)
                    .join(", ")}
                </p>
              )}
            </div>
          )}

          {/* Status actions */}
          {actions.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                Update status
              </span>
              {actions.map((action) => {
                const isBusy = busy === action.status;
                const disabled = busy !== null;
                const variant =
                  action.kind === "primary"
                    ? "btn-primary"
                    : action.kind === "outline"
                      ? "btn-outline-dark"
                      : "btn-ghost-dark !text-f1";
                return (
                  <button
                    key={action.status}
                    type="button"
                    disabled={disabled}
                    onClick={() => void updateStatus(action.status)}
                    className={`btn btn-sm ${variant}`}
                  >
                    {isBusy ? (
                      <Spinner size={14} />
                    ) : action.status === "on_the_way" ? (
                      <Navigation size={14} />
                    ) : action.status === "completed" ? (
                      <Check size={15} />
                    ) : action.status === "cancelled" ? (
                      <Ban size={14} />
                    ) : (
                      <ArrowRight size={14} />
                    )}
                    {isBusy ? "Saving…" : action.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-[12.5px] font-medium text-emerald-800">
              <Check size={15} />
              Wash completed and payment marked as paid.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export function ScheduleTab({ data, notify }: ScheduleTabProps) {
  const router = useRouter();
  const [navigating, setNavigating] = useState(false);

  const viewDate = data.date;
  const today = data.today;
  const bookings = data.bookings
    .slice()
    .sort((a, b) =>
      a.slotTime === b.slotTime
        ? a.createdAt.localeCompare(b.createdAt)
        : a.slotTime.localeCompare(b.slotTime),
    );

  const counts = {
    total: bookings.length,
    confirmed: bookings.filter((b) => b.status === "confirmed").length,
    onTheWay: bookings.filter((b) => b.status === "on_the_way").length,
    completed: bookings.filter((b) => b.status === "completed").length,
    cancelled: bookings.filter((b) => b.status === "cancelled").length,
  };

  function goToDate(date: string) {
    if (!isISODate(date) || date === viewDate) return;
    setNavigating(true);
    router.push(`/admin?date=${date}`);
  }

  const diff = diffDaysISO(viewDate, today);
  const relative =
    diff === 0
      ? "Today"
      : diff === 1
        ? "Tomorrow"
        : diff === -1
          ? "Yesterday"
          : formatRelativeDate(viewDate, today);

  return (
    <div>
      {/* Date navigator */}
      <div className="flex flex-col gap-4 border border-line bg-white p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => goToDate(addDaysISO(viewDate, -1))}
            disabled={navigating}
            aria-label="Previous day"
            className="grid h-11 w-11 shrink-0 place-items-center border border-line text-ink transition-colors hover:border-ink disabled:opacity-40"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="min-w-0 flex-1 px-1 text-center sm:min-w-[260px]">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">
              {relative}
            </p>
            <p className="mt-0.5 truncate font-display text-[1.65rem] font-extrabold uppercase leading-none tracking-[0.02em]">
              {formatDateMedium(viewDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => goToDate(addDaysISO(viewDate, 1))}
            disabled={navigating}
            aria-label="Next day"
            className="grid h-11 w-11 shrink-0 place-items-center border border-line text-ink transition-colors hover:border-ink disabled:opacity-40"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="schedule-date" className="sr-only">
            Jump to date
          </label>
          <div className="relative">
            <Calendar
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              id="schedule-date"
              type="date"
              value={viewDate}
              onChange={(event) => goToDate(event.target.value)}
              className="field !min-h-[42px] !w-[168px] !py-2 !pl-9 text-sm"
            />
          </div>
          {viewDate !== today && (
            <button
              type="button"
              onClick={() => goToDate(today)}
              className="btn btn-dark btn-sm"
            >
              Today
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Counts */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <StatTile label="Scheduled" value={counts.total} accent />
        <StatTile label="Confirmed" value={counts.confirmed} />
        <StatTile label="On the way" value={counts.onTheWay} />
        <StatTile label="Completed" value={counts.completed} />
        <StatTile label="Cancelled" value={counts.cancelled} />
      </div>

      {/* Booking list */}
      <div className="mt-5">
        {navigating && (
          <div className="mb-3 flex items-center gap-2 text-[13px] font-medium text-muted" role="status">
            <Spinner size={15} className="text-f1" />
            Loading schedule…
          </div>
        )}
        {bookings.length === 0 ? (
          <div className="border border-line bg-white p-8 text-center sm:p-12">
            <span className="mx-auto grid h-14 w-14 place-items-center bg-ink text-white">
              <Calendar size={26} />
            </span>
            <h3 className="mt-5 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em]">
              No washes booked {diff === 0 ? "today" : `on ${formatDateMedium(viewDate)}`}
            </h3>
            <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-muted">
              When a customer books this date, their booking appears here in time order with
              call, WhatsApp and map shortcuts.
            </p>
            <button
              type="button"
              onClick={() => goToDate(addDaysISO(viewDate, 1))}
              className="btn btn-outline-dark btn-sm mt-5"
            >
              View next day
              <ArrowRight size={15} />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} notify={notify} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
