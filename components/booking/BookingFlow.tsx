"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

import { BookingSummaryCard } from "@/components/booking/BookingSummaryCard";
import { ConfirmationView } from "@/components/booking/ConfirmationView";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BikeIcon,
  Calendar,
  CarIcon,
  Check,
  Clock,
  Droplet,
  Plug,
  Shield,
  Spinner,
  Wallet,
  WhatsApp,
} from "@/components/ui/Icons";
import { dateStripLabel, formatDuration, formatRupees, vehicleTypeLabel } from "@/lib/config";
import { BOOKING_WINDOW_DAYS, SLOT_TIMES } from "@/lib/constants";
import {
  diffDaysISO,
  formatDateShort,
  formatMonthShort,
  formatWeekday,
  generateDateStrip,
} from "@/lib/dates";
import { addonsForGroup, getQuote, packagesWithPrice } from "@/lib/pricing";
import type {
  AvailabilityResponse,
  BookingConfirmation,
  Catalog,
  PaymentMethod,
  SlotAvailability,
  VehicleGroup,
  VehicleType,
} from "@/lib/types";
import {
  bookingDetailsSchema,
  flattenZodErrors,
  type BookingDetailsInput,
} from "@/lib/validation";
import { VEHICLES, VEHICLE_GROUPS } from "@/lib/vehicles";

type Step = 1 | 2 | 3;

interface BookingFlowProps {
  catalog: Catalog;
  todayISO: string;
  initial: {
    vehicle?: string;
    packageSlug?: string;
    date?: string;
    time?: string;
  };
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function unavailableLabel(slot: SlotAvailability): string {
  switch (slot.reason) {
    case "booked":
      return "Booked";
    case "buffer":
      return "Buffer";
    case "blocked":
      return "Blocked";
    case "past":
      return "Passed";
    case "closing":
      return "Closes";
    default:
      return "Booked";
  }
}

function resolveInitial(
  catalog: Catalog,
  todayISO: string,
  initial: BookingFlowProps["initial"],
) {
  const vehicleTypes = Object.keys(VEHICLES) as VehicleType[];
  const wantedVehicle = vehicleTypes.includes(initial.vehicle as VehicleType)
    ? (initial.vehicle as VehicleType)
    : null;

  let vehicleType: VehicleType = wantedVehicle ?? "hatchback";
  let packages = packagesWithPrice(catalog, vehicleType);
  // If a package was pre-selected but does not fit the default vehicle, try to
  // keep the package and switch to a vehicle that supports it.
  if (initial.packageSlug && !packages.some((p) => p.slug === initial.packageSlug)) {
    for (const candidate of vehicleTypes) {
      const list = packagesWithPrice(catalog, candidate);
      if (list.some((p) => p.slug === initial.packageSlug)) {
        vehicleType = candidate;
        packages = list;
        break;
      }
    }
  }

  const packageSlug =
    (initial.packageSlug && packages.some((p) => p.slug === initial.packageSlug)
      ? initial.packageSlug
      : null) ??
    packages.find((p) => p.slug === "express-foam")?.slug ??
    packages[0]?.slug ??
    "";

  const lastDate = generateDateStrip(todayISO, BOOKING_WINDOW_DAYS).slice(-1)[0];
  const date =
    initial.date &&
    ISO_DATE_RE.test(initial.date) &&
    initial.date >= todayISO &&
    initial.date <= lastDate
      ? initial.date
      : todayISO;

  const time =
    initial.time && SLOT_TIMES.includes(initial.time) ? initial.time : "";

  return { vehicleType, packageSlug, date, time };
}

export function BookingFlow({ catalog, todayISO, initial }: BookingFlowProps) {
  const boot = useMemo(
    () => resolveInitial(catalog, todayISO, initial),
    [catalog, todayISO, initial],
  );

  const [step, setStep] = useState<Step>(1);
  const [vehicleType, setVehicleType] = useState<VehicleType>(boot.vehicleType);
  const [packageSlug, setPackageSlug] = useState(boot.packageSlug);
  const [addonSlugs, setAddonSlugs] = useState<string[]>([]);
  const [date, setDate] = useState(boot.date);
  const [slotTime, setSlotTime] = useState(boot.time);

  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [availLoading, setAvailLoading] = useState(false);
  const [availError, setAvailError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [slotNotice, setSlotNotice] = useState<string | null>(null);

  const [details, setDetails] = useState<{
    customerName: string;
    phone: string;
    vehicleNumber: string;
    address: string;
    hasWaterTap: boolean;
    hasPowerSocket: boolean;
    paymentMethod: PaymentMethod;
  }>({
    customerName: "",
    phone: "",
    vehicleNumber: "",
    address: "",
    hasWaterTap: true,
    hasPowerSocket: false,
    paymentMethod: "upi",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    booking: BookingConfirmation;
    details: BookingDetailsInput;
  } | null>(null);

  const stepTop = useRef<HTMLDivElement | null>(null);

  const group: VehicleGroup = VEHICLES[vehicleType].group;
  const packages = useMemo(() => packagesWithPrice(catalog, vehicleType), [catalog, vehicleType]);
  const addons = useMemo(() => addonsForGroup(catalog, group), [catalog, group]);
  const quote = useMemo(
    () => getQuote(catalog, vehicleType, packageSlug, addonSlugs),
    [catalog, vehicleType, packageSlug, addonSlugs],
  );
  const durationMinutes = quote?.durationMinutes ?? 45;
  const dateStrip = useMemo(
    () => generateDateStrip(todayISO, BOOKING_WINDOW_DAYS),
    [todayISO],
  );

  // Load live availability whenever the slot step is open, the date changes or
  // the wash duration changes (package/add-on selection).
  useEffect(() => {
    if (step !== 2) return;
    let cancelled = false;
    setAvailLoading(true);
    setAvailError(null);
    fetch(`/api/availability?date=${encodeURIComponent(date)}&duration=${durationMinutes}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(payload?.error?.message ?? "Could not load slots.");
        }
        return payload as AvailabilityResponse;
      })
      .then((data) => {
        if (cancelled) return;
        setAvailability(data);
        setSlotTime((current) => {
          if (!current) return current;
          const found = data.slots.find((s) => s.time === current);
          return found && found.available ? current : "";
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setAvailability(null);
        setAvailError(
          error instanceof Error
            ? error.message
            : "Could not load live slots. Check your connection and try again.",
        );
      })
      .finally(() => {
        if (!cancelled) setAvailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [step, date, durationMinutes, refreshKey]);

  const goToStep = useCallback((next: Step) => {
    setStep(next);
    setSlotNotice(null);
    if (next !== 3) setFormError(null);
    window.requestAnimationFrame(() => {
      stepTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  function chooseVehicle(next: VehicleType) {
    setVehicleType(next);
    const nextPackages = packagesWithPrice(catalog, next);
    if (!nextPackages.some((p) => p.slug === packageSlug)) {
      const fallback =
        nextPackages.find((p) => p.slug === "express-foam")?.slug ??
        nextPackages[0]?.slug ??
        "";
      setPackageSlug(fallback);
    }
    const nextGroup = VEHICLES[next].group;
    const allowed = new Set(addonsForGroup(catalog, nextGroup).map((a) => a.slug));
    setAddonSlugs((current) => current.filter((slug) => allowed.has(slug)));
  }

  function toggleAddon(slug: string) {
    setAddonSlugs((current) =>
      current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug],
    );
  }

  function selectDate(next: string) {
    setDate(next);
    setSlotTime("");
    setSlotNotice(null);
  }

  function setField<K extends keyof typeof details>(key: K, value: (typeof details)[K]) {
    setDetails((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key as string]) return current;
      const next = { ...current };
      delete next[key as string];
      return next;
    });
  }

  function continueFromService() {
    if (!quote) return;
    goToStep(2);
  }

  function continueFromSlot() {
    if (!slotTime) return;
    goToStep(3);
  }

  async function submitBooking() {
    if (!quote || submitting) return;
    const normalizedVehicle = details.vehicleNumber.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const parsed = bookingDetailsSchema.safeParse({
      ...details,
      vehicleNumber: normalizedVehicle,
    });
    if (!parsed.success) {
      setErrors(flattenZodErrors(parsed.error));
      setFormError("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setErrors({});
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          vehicleType,
          packageSlug,
          addonSlugs,
          bookingDate: date,
          slotTime,
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const code: string | undefined = payload?.error?.code;
        if (code === "SLOT_TAKEN" || code === "SLOT_BLOCKED" || code === "INVALID_SLOT") {
          setSlotTime("");
          setSlotNotice(payload?.error?.message ?? "That slot is no longer available. Pick another time.");
          setRefreshKey((k) => k + 1);
          goToStep(2);
          return;
        }
        if (payload?.error?.fields) setErrors(payload.error.fields);
        setFormError(
          payload?.error?.message ?? "We couldn't save your booking. Please try again.",
        );
        return;
      }
      const booking = payload?.booking as BookingConfirmation | undefined;
      if (!booking) {
        setFormError("We couldn't save your booking. Please try again.");
        return;
      }
      setConfirmation({ booking, details: parsed.data });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setFormError("Network problem. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <ConfirmationView booking={confirmation.booking} details={confirmation.details} />
    );
  }

  if (!quote) {
    return (
      <section className="bg-smoke py-16">
        <div className="wrap">
          <div className="mx-auto max-w-lg border border-line bg-white p-8 text-center">
            <p className="font-display text-3xl font-extrabold uppercase">
              This package is not open right now.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Pick another wash package and try again. The price board updates live.
            </p>
            <Link href="/services" className="btn btn-primary mt-6">
              See prices
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const selectedSlot = availability?.slots.find((s) => s.time === slotTime);
  const steps: Array<{ id: Step; label: string }> = [
    { id: 1, label: "Service" },
    { id: 2, label: "Slot" },
    { id: 3, label: "Details" },
  ];

  return (
    <>
      {/* Page header */}
      <section className="relative overflow-hidden bg-carbon-grid text-white">
        <div
          className="pointer-events-none absolute -right-16 top-0 hidden h-64 w-64 rotate-12 bg-checker opacity-40 lg:block"
          aria-hidden="true"
        />
        <div className="wrap relative py-9 sm:py-11">
          <p className="eyebrow text-white/60">Book a wash</p>
          <h1 className="display-hero mt-3 text-[clamp(2.6rem,7vw,4.4rem)]">
            Three steps to a <span className="text-f1">clean ride.</span>
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/62">
            Pick your car or two-wheeler, choose a live slot in Velachery and share your
            address. No prepayment — pay via UPI or cash after the wash.
          </p>
        </div>
      </section>

      <section className="bg-smoke py-8 sm:py-12">
        <div className="wrap">
          {/* Step indicator */}
          <ol className="grid grid-cols-3 gap-2 sm:flex sm:gap-3" aria-label="Booking steps">
            {steps.map((item) => {
              const active = step === item.id;
              const done = step > item.id;
              return (
                <li key={item.id} className="sm:flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.id < step) goToStep(item.id);
                    }}
                    disabled={item.id > step}
                    aria-current={active ? "step" : undefined}
                    className={`flex w-full items-center gap-2.5 border px-3 py-2.5 text-left transition-colors sm:px-4 ${
                      active
                        ? "border-ink bg-ink text-white"
                        : done
                          ? "border-f1/40 bg-white text-ink hover:border-f1"
                          : "border-line bg-white/60 text-muted"
                    } ${item.id > step ? "cursor-not-allowed" : ""}`}
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center font-display text-[16px] font-black leading-none ${
                        active
                          ? "bg-f1 text-white"
                          : done
                            ? "bg-f1 text-white"
                            : "bg-smoke text-muted"
                      }`}
                    >
                      {done ? <Check size={15} strokeWidth={2.8} /> : item.id}
                    </span>
                    <span className="font-display text-[17px] font-bold uppercase leading-none tracking-[0.05em] sm:text-[19px]">
                      {item.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div ref={stepTop} className="mt-6 scroll-mt-24">
            <div className="grid gap-6 lg:grid-cols-12 lg:gap-7">
              {/* Main column */}
              <div className="lg:col-span-7 xl:col-span-8">
                {step === 1 && (
                  <div className="border border-line bg-white">
                    <div className="h-1 bg-f1" aria-hidden="true" />
                    <div className="p-5 sm:p-7">
                      {/* Vehicle type */}
                      <p className="eyebrow text-f1">Step 01 · Your vehicle</p>
                      <h2 className="mt-3 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em] sm:text-[2.3rem]">
                        What are we washing?
                      </h2>

                      <div className="mt-5 grid gap-5 sm:grid-cols-2">
                        {VEHICLE_GROUPS.map((item) => {
                          const Icon = item.group === "car" ? CarIcon : BikeIcon;
                          return (
                            <div key={item.group}>
                              <p className="field-label flex items-center gap-2">
                                <Icon size={16} className="text-f1" />
                                {item.label}
                              </p>
                              <div
                                className={`grid gap-2 ${
                                  item.types.length === 3
                                    ? "grid-cols-2 sm:grid-cols-3"
                                    : "grid-cols-2"
                                }`}
                              >
                                {item.types.map((type) => {
                                  const active = vehicleType === type;
                                  return (
                                    <button
                                      key={type}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => chooseVehicle(type)}
                                      className={`min-h-[54px] min-w-0 border px-3 py-2 text-left transition-all ${
                                        active
                                          ? "border-f1 bg-f1 text-white shadow-[0_8px_20px_rgba(225,6,0,0.2)]"
                                          : "border-line bg-white text-ink hover:border-ink"
                                      }`}
                                    >
                                      <span className="block font-display text-[19px] font-bold uppercase leading-none tracking-[0.04em]">
                                        {VEHICLES[type].label}
                                      </span>
                                      <span
                                        className={`mt-1 block break-words text-[11px] font-medium leading-tight ${
                                          active ? "text-white/80" : "text-muted"
                                        }`}
                                      >
                                        {VEHICLES[type].shortHint}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Packages */}
                      <p className="eyebrow mt-9 text-f1">Step 01 · Wash package</p>
                      <h2 className="mt-3 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em] sm:text-[2.3rem]">
                        Pick your clean.
                      </h2>

                      {packages.length === 0 ? (
                        <div className="mt-5 border border-line bg-smoke p-6 text-sm text-muted">
                          No wash packages are open for a {vehicleTypeLabel(vehicleType)} right
                          now. WhatsApp us and we will sort it out.
                        </div>
                      ) : (
                        <div className="mt-5 space-y-3" role="radiogroup" aria-label="Wash package">
                          {packages.map((pkg) => {
                            const active = packageSlug === pkg.slug;
                            const features = pkg.features[group] ?? [];
                            return (
                              <button
                                key={pkg.slug}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => setPackageSlug(pkg.slug)}
                                className={`block w-full border p-4 text-left transition-all sm:p-5 ${
                                  active
                                    ? "border-ink bg-ink text-white shadow-[0_16px_40px_rgba(10,10,10,0.18)]"
                                    : "border-line bg-white text-ink hover:border-ink"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-display text-[1.7rem] font-extrabold uppercase leading-none tracking-[0.015em] sm:text-[2rem]">
                                        {pkg.name}
                                      </span>
                                      {pkg.badge && (
                                        <span
                                          className={`px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-[0.12em] ${
                                            active
                                              ? "bg-f1 text-white"
                                              : "border border-line bg-smoke text-ink"
                                          }`}
                                        >
                                          {pkg.badge}
                                        </span>
                                      )}
                                    </div>
                                    <p
                                      className={`mt-1.5 text-sm font-semibold ${
                                        active ? "text-f1-bright" : "text-f1"
                                      }`}
                                    >
                                      {pkg.tagline}
                                    </p>
                                  </div>
                                  <div className="shrink-0 text-right">
                                    <p className="font-display text-[2.2rem] font-black leading-none">
                                      {formatRupees(pkg.price)}
                                    </p>
                                    <p
                                      className={`mt-1 flex items-center justify-end gap-1 text-[12px] font-medium ${
                                        active ? "text-white/60" : "text-muted"
                                      }`}
                                    >
                                      <Clock size={12} />
                                      {formatDuration(pkg.durationMinutes)}
                                    </p>
                                  </div>
                                </div>
                                <p
                                  className={`mt-3 text-[14px] leading-relaxed ${
                                    active ? "text-white/70" : "text-muted"
                                  }`}
                                >
                                  {pkg.description}
                                </p>
                                {features.length > 0 && (
                                  <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                                    {features.map((feature) => (
                                      <li
                                        key={feature}
                                        className={`flex items-start gap-2 text-[13px] leading-snug ${
                                          active ? "text-white/75" : "text-ink/80"
                                        }`}
                                      >
                                        <Check
                                          size={13}
                                          strokeWidth={2.6}
                                          className={`mt-0.5 shrink-0 ${
                                            active ? "text-f1-bright" : "text-f1"
                                          }`}
                                        />
                                        {feature}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Add-ons */}
                      <p className="eyebrow mt-9 text-f1">Optional add-ons</p>
                      <h2 className="mt-3 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em] sm:text-[2.3rem]">
                        Go a little extra.
                      </h2>

                      {addons.length === 0 ? (
                        <p className="mt-4 text-sm text-muted">
                          No add-ons for this vehicle type right now.
                        </p>
                      ) : (
                        <div className="mt-5 grid gap-3 sm:grid-cols-2">
                          {addons.map((addon) => {
                            const checked = addonSlugs.includes(addon.slug);
                            return (
                              <label
                                key={addon.slug}
                                className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors ${
                                  checked
                                    ? "border-f1 bg-[#FFF6F6]"
                                    : "border-line bg-white hover:border-ink"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAddon(addon.slug)}
                                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#e10600]"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-start justify-between gap-3">
                                    <span className="font-display text-[1.35rem] font-bold uppercase leading-none tracking-[0.02em]">
                                      {addon.name}
                                    </span>
                                    <span className="shrink-0 text-right">
                                      <span className="block font-display text-[1.35rem] font-black leading-none text-f1">
                                        +{formatRupees(addon.price)}
                                      </span>
                                      <span className="mt-0.5 block text-[11px] font-medium text-muted">
                                        +{formatDuration(addon.durationMinutes)}
                                      </span>
                                    </span>
                                  </span>
                                  <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">
                                    {addon.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-7 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="flex items-center gap-2 text-sm text-muted">
                          <Shield size={16} className="shrink-0 text-f1" />
                          Pay only after the wash, via UPI or cash.
                        </p>
                        <div className="lg:hidden">
                          <button
                            type="button"
                            onClick={continueFromService}
                            disabled={!quote}
                            className="btn btn-primary w-full px-7"
                          >
                            Choose date &amp; time
                            <ArrowRight size={17} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="border border-line bg-white">
                    <div className="h-1 bg-f1" aria-hidden="true" />
                    <div className="p-5 sm:p-7">
                      <p className="eyebrow text-f1">Step 02 · Date &amp; time</p>
                      <h2 className="mt-3 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em] sm:text-[2.3rem]">
                        Choose your slot.
                      </h2>
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                        <span>
                          {formatDuration(durationMinutes)} wash for a{" "}
                          {vehicleTypeLabel(vehicleType)}.
                        </span>
                        <span className="text-muted/80">
                          A 30-minute travel buffer is blocked around it automatically.
                        </span>
                      </p>

                      {slotNotice && (
                        <div
                          role="alert"
                          className="mt-5 flex items-start gap-2.5 border border-f1/30 bg-[#FFF5F5] px-4 py-3 text-sm text-f1"
                        >
                          <AlertCircle size={17} className="mt-0.5 shrink-0" />
                          {slotNotice}
                        </div>
                      )}

                      {/* Date strip */}
                      <p className="field-label mt-6">Pick a day</p>
                      <div
                        className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
                        role="group"
                        aria-label="Booking date"
                      >
                        {dateStrip.map((day) => {
                          const active = day === date;
                          const isToday = diffDaysISO(day, todayISO) === 0;
                          const isTomorrow = diffDaysISO(day, todayISO) === 1;
                          return (
                            <button
                              key={day}
                              type="button"
                              aria-pressed={active}
                              onClick={() => selectDate(day)}
                              className={`flex min-w-[76px] shrink-0 flex-col items-center border px-2.5 py-2.5 transition-all ${
                                active
                                  ? "border-ink bg-ink text-white"
                                  : "border-line bg-white text-ink hover:border-ink"
                              }`}
                            >
                              <span
                                className={`text-[10px] font-bold uppercase tracking-[0.1em] ${
                                  active ? "text-f1-bright" : "text-muted"
                                }`}
                              >
                                {isToday ? "Today" : isTomorrow ? "Tmrw" : formatWeekday(day)}
                              </span>
                              <span className="mt-1 font-display text-[1.9rem] font-black leading-none">
                                {day.slice(8, 10)}
                              </span>
                              <span
                                className={`mt-0.5 text-[10px] font-semibold uppercase ${
                                  active ? "text-white/60" : "text-muted"
                                }`}
                              >
                                {formatMonthShort(day)} {day.slice(0, 4)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-[12.5px] text-muted">
                        {dateStripLabel(date, todayISO)} · {formatDateShort(date)} — booking
                        opens up to {BOOKING_WINDOW_DAYS} days ahead.
                      </p>

                      {/* Slot grid */}
                      <div className="mt-6 flex items-center justify-between gap-3">
                        <p className="field-label !mb-0">Pick a time</p>
                        {availLoading && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                            <Spinner size={14} className="text-f1" />
                            Checking live slots…
                          </span>
                        )}
                      </div>

                      {availError ? (
                        <div className="mt-3 border border-line bg-smoke p-5 text-sm text-muted">
                          <p className="flex items-start gap-2 font-medium text-ink">
                            <AlertCircle size={17} className="mt-0.5 shrink-0 text-f1" />
                            {availError}
                          </p>
                          <button
                            type="button"
                            onClick={() => setRefreshKey((k) => k + 1)}
                            className="btn btn-outline-dark btn-sm mt-4"
                          >
                            Try again
                          </button>
                        </div>
                      ) : availLoading && !availability ? (
                        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {Array.from({ length: 12 }).map((_, i) => (
                            <div key={i} className="skeleton h-[58px] border border-line" />
                          ))}
                        </div>
                      ) : availability ? (
                        <>
                          {availability.dayBlocked && (
                            <div className="mt-3 flex items-start gap-2.5 border border-f1/30 bg-[#FFF5F5] px-4 py-3 text-sm text-f1">
                              <AlertCircle size={17} className="mt-0.5 shrink-0" />
                              The operator is off on this day. Please pick another date or
                              message us on WhatsApp.
                            </div>
                          )}
                          <div
                            className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4"
                            role="group"
                            aria-label="Time slot"
                          >
                            {availability.slots.map((slot) => {
                              const active = slotTime === slot.time;
                              const disabled = !slot.available;
                              return (
                                <button
                                  key={slot.time}
                                  type="button"
                                  disabled={disabled}
                                  aria-pressed={active}
                                  onClick={() => {
                                    setSlotTime(slot.time);
                                    setSlotNotice(null);
                                  }}
                                  className={`flex min-h-[58px] flex-col items-center justify-center border px-2 py-2 transition-all ${
                                    active
                                      ? "border-f1 bg-f1 text-white shadow-[0_8px_20px_rgba(225,6,0,0.22)]"
                                      : disabled
                                        ? "cursor-not-allowed border-line bg-smoke text-muted/70"
                                        : "border-line bg-white text-ink hover:border-ink"
                                  }`}
                                >
                                  <span className="font-display text-[1.25rem] font-bold leading-none tracking-[0.03em]">
                                    {slot.label}
                                  </span>
                                  <span
                                    className={`mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                                      active
                                        ? "text-white/80"
                                        : disabled
                                          ? "text-muted/70"
                                          : "text-muted"
                                    }`}
                                  >
                                    {disabled ? unavailableLabel(slot) : "Available"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-muted">
                            <Clock size={14} className="mt-0.5 shrink-0 text-f1" />
                            Grey slots are already booked, reserved for travel or blocked by
                            the operator. Slots refresh from the database every time you open
                            this step.
                          </p>
                        </>
                      ) : null}

                      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={() => goToStep(1)}
                          className="btn btn-outline-dark"
                        >
                          <ArrowLeft size={16} />
                          Back to service
                        </button>
                        <button
                          type="button"
                          onClick={continueFromSlot}
                          disabled={!slotTime}
                          className="btn btn-primary px-7"
                        >
                          Add your details
                          <ArrowRight size={17} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <form
                    id="booking-details-form"
                    noValidate
                    onSubmit={(event) => {
                      event.preventDefault();
                      void submitBooking();
                    }}
                    className="border border-line bg-white"
                  >
                    <div className="h-1 bg-f1" aria-hidden="true" />
                    <div className="p-5 sm:p-7">
                      <p className="eyebrow text-f1">Step 03 · Your details</p>
                      <h2 className="mt-3 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em] sm:text-[2.3rem]">
                        Where do we pull up?
                      </h2>
                      <p className="mt-2 text-sm text-muted">
                        Your number is used only for this booking and its WhatsApp updates.
                      </p>

                      {formError && (
                        <div
                          role="alert"
                          className="mt-5 flex items-start gap-2.5 border border-f1/30 bg-[#FFF5F5] px-4 py-3 text-sm text-f1"
                        >
                          <AlertCircle size={17} className="mt-0.5 shrink-0" />
                          {formError}
                        </div>
                      )}

                      <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="customerName" className="field-label">
                            Full name
                          </label>
                          <input
                            id="customerName"
                            name="customerName"
                            type="text"
                            autoComplete="name"
                            value={details.customerName}
                            onChange={(e) => setField("customerName", e.target.value)}
                            placeholder="e.g. Arun Kumar"
                            aria-invalid={Boolean(errors.customerName)}
                            className="field"
                          />
                          {errors.customerName && (
                            <p className="mt-1.5 text-[12.5px] font-medium text-f1">
                              {errors.customerName}
                            </p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="phone" className="field-label">
                            Phone / WhatsApp number
                          </label>
                          <input
                            id="phone"
                            name="phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            value={details.phone}
                            onChange={(e) => setField("phone", e.target.value)}
                            placeholder="10-digit mobile number"
                            aria-invalid={Boolean(errors.phone)}
                            className="field"
                          />
                          {errors.phone && (
                            <p className="mt-1.5 text-[12.5px] font-medium text-f1">
                              {errors.phone}
                            </p>
                          )}
                        </div>

                        <div className="sm:col-span-2">
                          <label htmlFor="vehicleNumber" className="field-label">
                            Vehicle number
                          </label>
                          <input
                            id="vehicleNumber"
                            name="vehicleNumber"
                            type="text"
                            autoCapitalize="characters"
                            value={details.vehicleNumber}
                            onChange={(e) => setField("vehicleNumber", e.target.value)}
                            placeholder="e.g. TN09AB1234"
                            aria-invalid={Boolean(errors.vehicleNumber)}
                            className="field font-mono uppercase tracking-wide"
                          />
                          {errors.vehicleNumber && (
                            <p className="mt-1.5 text-[12.5px] font-medium text-f1">
                              {errors.vehicleNumber}
                            </p>
                          )}
                        </div>

                        <div className="sm:col-span-2">
                          <label htmlFor="address" className="field-label">
                            Apartment / door no, street &amp; area in Velachery
                          </label>
                          <textarea
                            id="address"
                            name="address"
                            autoComplete="street-address"
                            rows={3}
                            value={details.address}
                            onChange={(e) => setField("address", e.target.value)}
                            placeholder="e.g. Flat 3B, Ram Nagar 2nd Street, Velachery, Chennai"
                            aria-invalid={Boolean(errors.address)}
                            className="field"
                          />
                          {errors.address && (
                            <p className="mt-1.5 text-[12.5px] font-medium text-f1">
                              {errors.address}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Water & power toggles */}
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        <label
                          className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors ${
                            details.hasWaterTap
                              ? "border-f1 bg-[#FFF6F6]"
                              : "border-line bg-white hover:border-ink"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={details.hasWaterTap}
                            onChange={(e) => setField("hasWaterTap", e.target.checked)}
                            className="mt-0.5 h-5 w-5 shrink-0 accent-[#e10600]"
                          />
                          <span>
                            <span className="flex items-center gap-2 font-display text-[1.3rem] font-bold uppercase leading-none tracking-[0.02em]">
                              <Droplet size={17} className="text-f1" />
                              Water tap available?
                            </span>
                            <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">
                              Tick if we can connect a hose at your parking spot. No tap? Add
                              Waterless Wash in step 1.
                            </span>
                          </span>
                        </label>

                        <label
                          className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors ${
                            details.hasPowerSocket
                              ? "border-f1 bg-[#FFF6F6]"
                              : "border-line bg-white hover:border-ink"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={details.hasPowerSocket}
                            onChange={(e) => setField("hasPowerSocket", e.target.checked)}
                            className="mt-0.5 h-5 w-5 shrink-0 accent-[#e10600]"
                          />
                          <span>
                            <span className="flex items-center gap-2 font-display text-[1.3rem] font-bold uppercase leading-none tracking-[0.02em]">
                              <Plug size={17} className="text-f1" />
                              Power socket available?
                            </span>
                            <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">
                              Optional — our kit runs on battery. It just tells the operator
                              what to expect.
                            </span>
                          </span>
                        </label>
                      </div>

                      {/* Payment */}
                      <p className="field-label mt-7">How will you pay?</p>
                      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Payment method">
                        {(
                          [
                            {
                              value: "upi" as PaymentMethod,
                              title: "UPI after wash",
                              copy: "Scan or send to our UPI ID once the wash is done.",
                              icon: <Wallet size={19} />,
                            },
                            {
                              value: "cash" as PaymentMethod,
                              title: "Cash after wash",
                              copy: "Keep exact change ready. UPI also works on the spot.",
                              icon: <Shield size={19} />,
                            },
                          ] as const
                        ).map((option) => {
                          const active = details.paymentMethod === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setField("paymentMethod", option.value)}
                              className={`flex items-start gap-3 border p-4 text-left transition-all ${
                                active
                                  ? "border-ink bg-ink text-white"
                                  : "border-line bg-white text-ink hover:border-ink"
                              }`}
                            >
                              <span
                                className={`grid h-9 w-9 shrink-0 place-items-center ${
                                  active ? "bg-f1 text-white" : "bg-smoke text-f1"
                                }`}
                              >
                                {option.icon}
                              </span>
                              <span>
                                <span className="block font-display text-[1.3rem] font-bold uppercase leading-none tracking-[0.02em]">
                                  {option.title}
                                </span>
                                <span
                                  className={`mt-1.5 block text-[13px] leading-relaxed ${
                                    active ? "text-white/65" : "text-muted"
                                  }`}
                                >
                                  {option.copy}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={() => goToStep(2)}
                          className="btn btn-outline-dark"
                        >
                          <ArrowLeft size={16} />
                          Back to slots
                        </button>
                        <div className="lg:hidden">
                          <button
                            type="submit"
                            disabled={submitting}
                            className="btn btn-primary w-full px-7"
                          >
                            {submitting ? (
                              <>
                                <Spinner size={17} />
                                Locking your slot…
                              </>
                            ) : (
                              <>
                                Confirm booking · {formatRupees(quote.total)}
                                <ArrowRight size={17} />
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                )}
              </div>

              {/* Summary column */}
              <div className="lg:col-span-5 xl:col-span-4">
                <div className="lg:sticky lg:top-[88px]">
                  <BookingSummaryCard
                    quote={quote}
                    bookingDate={step >= 2 ? date : undefined}
                    slotTime={step >= 2 && slotTime ? slotTime : undefined}
                  />

                  <div className="mt-4 hidden lg:block">
                    {step === 1 && (
                      <button
                        type="button"
                        onClick={continueFromService}
                        disabled={!quote}
                        className="btn btn-primary btn-lg btn-block"
                      >
                        Choose date &amp; time
                        <ArrowRight size={18} />
                      </button>
                    )}
                    {step === 2 && (
                      <button
                        type="button"
                        onClick={continueFromSlot}
                        disabled={!slotTime}
                        className="btn btn-primary btn-lg btn-block"
                      >
                        Add your details
                        <ArrowRight size={18} />
                      </button>
                    )}
                    {step === 3 && (
                      <button
                        type="submit"
                        form="booking-details-form"
                        disabled={submitting}
                        className="btn btn-primary btn-lg btn-block"
                      >
                        {submitting ? (
                          <>
                            <Spinner size={18} />
                            Locking your slot…
                          </>
                        ) : (
                          <>
                            Confirm booking · {formatRupees(quote.total)}
                            <ArrowRight size={18} />
                          </>
                        )}
                      </button>
                    )}

                    {step === 2 && !slotTime && (
                      <p className="mt-2 text-center text-[12.5px] text-muted">
                        Pick an available time slot to continue.
                      </p>
                    )}
                  </div>

                  <ul className="mt-4 space-y-2 border border-line bg-white p-4 text-[13px] leading-relaxed text-muted">
                    <li className="flex items-start gap-2">
                      <Calendar size={15} className="mt-0.5 shrink-0 text-f1" />
                      Doorstep wash in Velachery, Chennai. One operator, no queues.
                    </li>
                    <li className="flex items-start gap-2">
                      <Clock size={15} className="mt-0.5 shrink-0 text-f1" />
                      Every booking reserves a 30-minute travel buffer.
                    </li>
                    <li className="flex items-start gap-2">
                      <WhatsApp size={15} className="mt-0.5 shrink-0 text-f1" />
                      After booking you can send the details on WhatsApp in one tap.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-muted">
            Already booked?{" "}
            <Link
              href="/track"
              className="font-semibold text-ink underline decoration-f1 decoration-2 underline-offset-2"
            >
              Track your booking
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
