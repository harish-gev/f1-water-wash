"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle,
  Clock,
  Copy,
  Droplet,
  MapPin,
  MessageCircle,
  Plug,
  Shield,
  Smartphone,
  User,
  Wallet,
  WhatsApp,
} from "@/components/ui/Icons";
import { BUSINESS, formatDuration, formatIndianPhone, formatRupees } from "@/lib/config";
import { formatDateLong, formatSlotLabel } from "@/lib/dates";
import type { BookingConfirmation, Quote } from "@/lib/types";
import type { BookingDetailsInput } from "@/lib/validation";
import { VEHICLES } from "@/lib/vehicles";
import { buildCustomerWhatsAppUrl } from "@/lib/whatsapp";

interface ConfirmationViewProps {
  booking: BookingConfirmation;
  details: BookingDetailsInput;
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to legacy copy
  }
  try {
    const el = document.createElement("textarea");
    el.value = value;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function ConfirmationView({ booking, details }: ConfirmationViewProps) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const quote: Quote = {
    vehicleType: booking.vehicleType,
    packageSlug: booking.packageSlug,
    packageName: booking.packageName,
    packagePrice: booking.packagePrice,
    addons: booking.addons,
    addonTotal: booking.addonTotal,
    total: booking.total,
    durationMinutes: booking.durationMinutes,
  };

  const waUrl = buildCustomerWhatsAppUrl({
    bookingRef: booking.bookingRef,
    customerName: details.customerName,
    phone: details.phone,
    vehicleType: booking.vehicleType,
    vehicleNumber: details.vehicleNumber,
    quote,
    bookingDate: booking.bookingDate,
    slotTime: booking.slotTime,
    address: details.address,
    paymentMethod: details.paymentMethod,
    hasWaterTap: details.hasWaterTap,
    hasPowerSocket: details.hasPowerSocket,
  });

  async function handleCopy() {
    const ok = await copyText(BUSINESS.upiId);
    setCopyState(ok ? "copied" : "failed");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopyState("idle"), 2400);
  }

  const vehicle = VEHICLES[booking.vehicleType];
  const isUpi = booking.paymentMethod === "upi";

  return (
    <>
      {/* Confirmed hero */}
      <section className="relative overflow-hidden bg-carbon-grid text-white">
        <div
          className="pointer-events-none absolute -right-10 -top-10 hidden h-64 w-64 rotate-12 bg-checker opacity-40 lg:block"
          aria-hidden="true"
        />
        <div className="wrap relative grid gap-9 py-11 sm:py-14 lg:grid-cols-12 lg:items-center lg:py-16">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center bg-f1 text-white">
                <Check size={25} strokeWidth={2.6} />
              </span>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/60">
                Booking confirmed
              </p>
            </div>
            <h1 className="display-hero mt-6 text-[clamp(3rem,8.5vw,5.6rem)]">
              You&apos;re in
              <br />
              the <span className="text-f1">grid.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-white/65">
              Your slot is locked and the 30-minute travel buffer is reserved around it.
              Send the booking to our WhatsApp so the operator has your details handy.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-lg"
              >
                <WhatsApp size={19} />
                Send Booking on WhatsApp
              </a>
              <Link
                href={`/track?ref=${encodeURIComponent(booking.bookingRef)}`}
                className="btn btn-outline-light btn-lg"
              >
                Track this booking
              </Link>
            </div>
            <p className="mt-4 text-[13px] text-white/42">
              No payment needed now. Pay via UPI or cash after the wash.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="relative border border-white/15 bg-ink/85 p-6 backdrop-blur sm:p-7">
              <div
                className="absolute left-0 top-0 h-full w-1 bg-f1"
                aria-hidden="true"
              />
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
                  Booking reference
                </p>
                <span className="inline-flex items-center gap-1.5 border border-f1/40 bg-f1/10 px-2.5 py-1 font-display text-[12px] font-bold uppercase tracking-[0.1em] text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-f1" aria-hidden="true" />
                  Confirmed
                </span>
              </div>
              <p className="mt-3 break-all font-mono text-[clamp(1.55rem,3.5vw,2.1rem)] font-semibold tracking-[-0.02em] text-white">
                {booking.bookingRef}
              </p>

              <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 border-t border-white/10 pt-5">
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/40">
                    Date
                  </dt>
                  <dd className="mt-1.5 flex items-start gap-2 text-sm font-medium leading-snug text-white/85">
                    <Calendar size={15} className="mt-0.5 shrink-0 text-f1-bright" />
                    {formatDateLong(booking.bookingDate)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/40">
                    Arrival slot
                  </dt>
                  <dd className="mt-1.5 flex items-start gap-2 text-sm font-medium leading-snug text-white/85">
                    <Clock size={15} className="mt-0.5 shrink-0 text-f1-bright" />
                    {formatSlotLabel(booking.slotTime)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/40">
                    Wash
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium leading-snug text-white/85">
                    {booking.packageName}
                    <span className="block text-xs font-normal text-white/45">
                      {vehicle.label} · {formatDuration(booking.durationMinutes)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/40">
                    Pay after wash
                  </dt>
                  <dd className="mt-1 font-display text-[2.3rem] font-black leading-none text-white">
                    {formatRupees(booking.total)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-smoke py-10 sm:py-14">
        <div className="wrap grid gap-6 lg:grid-cols-12 lg:gap-7">
          {/* Payment + next steps */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            <div className="relative overflow-hidden border border-line bg-white">
              <div className="h-1 bg-f1" aria-hidden="true" />
              <div className="p-5 sm:p-6">
                <p className="eyebrow text-f1">Payment</p>
                <h2 className="mt-3 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em]">
                  {isUpi ? "Pay by UPI after the wash." : "Keep cash ready — pay after the wash."}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  {isUpi
                    ? "No prepayment needed. Once you're happy with the finish, send the amount to our UPI ID below."
                    : `Please keep ${formatRupees(
                        booking.total,
                      )} ready in cash. You can also pay via UPI after the wash if you prefer.`}
                </p>

                <div className="mt-5 border border-ink bg-ink p-4 text-white">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/45">
                      {isUpi ? "UPI ID" : "Prefer UPI? Send to"}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/50">
                      <Shield size={13} className="text-f1-bright" />
                      {BUSINESS.upiName}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="break-all font-mono text-[19px] font-semibold tracking-[-0.01em] text-white">
                      {BUSINESS.upiId}
                    </p>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className={`btn btn-sm shrink-0 ${
                        copyState === "copied" ? "btn-light" : "btn-primary"
                      }`}
                    >
                      {copyState === "copied" ? <Check size={15} /> : <Copy size={15} />}
                      {copyState === "copied"
                        ? "Copied!"
                        : copyState === "failed"
                          ? "Select & copy"
                          : "Copy UPI ID"}
                    </button>
                  </div>
                  <p className="mt-3 border-t border-white/10 pt-3 text-xs text-white/45" aria-live="polite">
                    {copyState === "copied"
                      ? "UPI ID copied to your clipboard."
                      : copyState === "failed"
                        ? "Clipboard is blocked here — long-press the UPI ID to copy it."
                        : "Works with GPay, PhonePe, Paytm, BHIM or any UPI app."}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 text-sm">
                  <span className="text-muted">Amount due after wash</span>
                  <span className="font-display text-[1.6rem] font-extrabold leading-none">
                    {formatRupees(booking.total)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border border-line bg-white p-5 sm:p-6">
              <p className="eyebrow text-f1">What happens next</p>
              <ol className="mt-4 space-y-4">
                <li className="flex gap-3.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center bg-f1 font-display text-[16px] font-black text-white">
                    1
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Slot locked</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                      Confirmed for {formatDateLong(booking.bookingDate)} at{" "}
                      {formatSlotLabel(booking.slotTime)}.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center border border-line bg-smoke font-display text-[16px] font-black text-ink">
                    2
                  </span>
                  <div>
                    <p className="text-sm font-semibold">The operator heads over</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                      Track this booking anytime to see when the status changes to{" "}
                      <strong className="font-semibold text-ink">On the Way</strong>.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center border border-line bg-smoke font-display text-[16px] font-black text-ink">
                    3
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Sparkling clean, then pay</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                      Inspect the finish, then settle via {isUpi ? "UPI" : "cash or UPI"}.
                    </p>
                  </div>
                </li>
              </ol>
              <div className="mt-5 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
                Need to change something? Send us the booking reference on WhatsApp at{" "}
                <a
                  href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(
                    `Hi F1 Car Wash, regarding booking ${booking.bookingRef}:`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-ink underline decoration-f1 decoration-2 underline-offset-2"
                >
                  {formatIndianPhone(BUSINESS.whatsappNumber)}
                </a>
                .
              </div>
            </div>
          </div>

          {/* Booking sheet */}
          <div className="lg:col-span-7">
            <div className="border border-line bg-white">
              <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-7">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                    Booking sheet
                  </p>
                  <h2 className="mt-1 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em]">
                    {booking.packageName}
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 border border-f1/25 bg-[#FFF5F5] px-3 py-1.5 font-display text-[13px] font-bold uppercase tracking-[0.08em] text-f1">
                  <CheckCircle size={15} />
                  Confirmed
                </span>
              </div>

              <div className="grid gap-0 sm:grid-cols-2">
                <DetailCell
                  icon={<User size={17} />}
                  label="Customer"
                  value={details.customerName}
                  sub={formatIndianPhone(details.phone)}
                />
                <DetailCell
                  icon={<Wallet size={17} />}
                  label="Vehicle"
                  value={`${vehicle.label} · ${details.vehicleNumber}`}
                  sub={`Estimated wash time ${formatDuration(booking.durationMinutes)}`}
                />
                <DetailCell
                  icon={<Calendar size={17} />}
                  label="Slot"
                  value={`${formatSlotLabel(booking.slotTime)}, ${formatDateLong(booking.bookingDate)}`}
                  sub="30-min travel buffer included"
                />
                <DetailCell
                  icon={<MapPin size={17} />}
                  label="Service address"
                  value={details.address}
                  sub="Velachery, Chennai"
                />
                <DetailCell
                  icon={<Droplet size={17} />}
                  label="Water tap"
                  value={details.hasWaterTap ? "Available" : "Not available"}
                  sub={
                    details.hasWaterTap
                      ? "Regular foam wash is good to go"
                      : booking.addons.some((a) => a.slug === "waterless-wash")
                        ? "Waterless Wash added to your booking"
                        : "We'll carry a limited 20L reserve"
                  }
                />
                <DetailCell
                  icon={<Plug size={17} />}
                  label="Power socket"
                  value={details.hasPowerSocket ? "Available" : "Not available"}
                  sub={
                    details.hasPowerSocket
                      ? "Handy for extra detailing tools"
                      : "No problem — our kit runs on battery"
                  }
                />
              </div>

              <div className="border-t border-line px-5 py-5 sm:px-7">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                  Price breakdown
                </p>
                <div className="mt-4 space-y-2.5 text-[15px]">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-ink/75">
                      {booking.packageName}{" "}
                      <span className="text-muted">· {vehicle.label}</span>
                    </span>
                    <span className="font-medium">{formatRupees(booking.packagePrice)}</span>
                  </div>
                  {booking.addons.map((addon) => (
                    <div key={addon.slug} className="flex items-center justify-between gap-4">
                      <span className="text-ink/75">{addon.name}</span>
                      <span className="font-medium">{formatRupees(addon.price)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between gap-4 border-t border-ink pt-4">
                  <div>
                    <p className="font-display text-[1.5rem] font-extrabold uppercase leading-none tracking-[0.02em]">
                      Total
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {isUpi ? "Pay by UPI after the wash" : "Pay by cash after the wash"}
                    </p>
                  </div>
                  <p className="font-display text-[2.7rem] font-black leading-none">
                    {formatRupees(booking.total)}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-line bg-smoke px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <p className="flex items-center gap-2 text-sm text-muted">
                  <Smartphone size={16} className="shrink-0 text-f1" />
                  Send the booking on WhatsApp for easy coordination.
                </p>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm shrink-0"
                >
                  <WhatsApp size={16} />
                  Send on WhatsApp
                </a>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link
                href={`/track?ref=${encodeURIComponent(booking.bookingRef)}`}
                className="inline-flex items-center gap-2 font-display text-[18px] font-bold uppercase tracking-[0.05em] text-ink transition-colors hover:text-f1"
              >
                <MessageCircle size={18} className="text-f1" />
                Track booking status
                <ArrowRight size={17} />
              </Link>
              <Link
                href="/book"
                className="text-sm font-medium text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink"
              >
                Book another wash
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function DetailCell({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="border-b border-line px-5 py-5 sm:px-7 [&:nth-last-child(-n+2)]:border-b-0 sm:[&:nth-child(odd)]:border-r sm:[&:nth-last-child(2)]:border-b-0">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center bg-smoke text-f1">{icon}</span>
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">{label}</p>
          <p className="mt-1 break-words text-[15px] font-semibold leading-snug text-ink">
            {value}
          </p>
          {sub && <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{sub}</p>}
        </div>
      </div>
    </div>
  );
}
