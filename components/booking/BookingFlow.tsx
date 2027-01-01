"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { BookingSummaryCard } from "@/components/booking/BookingSummaryCard";
import { ConfirmationView } from "@/components/booking/ConfirmationView";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  BikeIcon,
  Calendar,
  CarIcon,
  Check,
  Clock,
  Droplet,
  Info,
  Plug,
  Shield,
  Smartphone,
  Spinner,
  Wallet,
  WhatsApp,
} from "@/components/ui/Icons";
import { BUSINESS, dateStripLabel, formatDuration, formatRupees } from "@/lib/config";
import { SLOT_TIMES, TRAVEL_BUFFER_MINUTES, BOOKING_LEAD_MINUTES } from "@/lib/constants";
import {
  addDaysISO,
  formatDateLong,
  formatDateMedium,
  formatMonthShort,
  formatRelativeDate,
  generateDateStrip,
  isISODate,
  latestBookableDate,
} from "@/lib/dates";
import {
  addonsForGroup,
  getQuote,
  normalizeAddonSlugs,
  packagesWithPrice,
} from "@/lib/pricing";
import type {
  AvailabilityResponse,
  BookingConfirmation,
  BookingStatus,
  Catalog,
  Quote,
  SlotUnavailableReason,
  VehicleGroup,
  VehicleType,
} from "@/lib/types";
import {
  bookingDetailsSchema,
  flattenZodErrors,
  type BookingDetailsInput,
} from "@/lib/validation";
import { VEHICLES, VEHICLE_GROUPS, groupForVehicle } from "@/lib/vehicles";

type Step = 1 | 2 | 3;

interface BookingFlowProps {
  catalog: Catalog;
  todayISO: string;
}

interface InitialState {
  vehicleType: VehicleType;
  packageSlug: string;
  addonSlugs: string[];
  date: string;
  time: string;
}

const STEP_META: Array<{ step: Step; label: string; short: string }> = [
  { step: 1, label: "Service", short: "Service" },
  { step: 2, label: "Slot", short: "Slot" },
  { step: 3, label: "Details", short: "Details" },
];

const REASON_TEXT: Record<SlotUnavailableReason, string> = {
  booked: "Already booked",
  buffer: "Inside the 30-min travel buffer",
  blocked: "Blocked off by the operator",
  past: "Passed or needs more notice",
  closing: "Ends after the 8:00 PM day close",
};

const FIELD_IDS: Record<string, string> = {
  customerName: "booking-name",
  phone: "booking-phone",
  vehicleNumber: "booking-vehicle",
  address: "booking-address",
};

function parseInitialState(
  catalog: Catalog,
  todayISO: string,
  params: URLSearchParams,
): InitialState {
  const rawVehicle = params.get("vehicle");
  const vehicleType: VehicleType = (
    VEHICLE_TYPES_SET.has(rawVehicle ?? "") ? rawVehicle : "hatchback"
  ) as VehicleType;
  const group = groupForVehicle(vehicleType);

  const addonCandidates = params
    .getAll("addon")
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
  const addonSlugs = normalizeAddonSlugs(catalog, group, addonCandidates);

  const availablePackages = packagesWithPrice(catalog, vehicleType);
  const rawPackage = params.get("package") ?? "";
  const packageSlug = availablePackages.some((p) => p.slug === rawPackage)
    ? rawPackage
    : (availablePackages.find((p) => p.slug === "express-foam")?.slug ??
      availablePackages[0]?.slug ??
      "");

  const rawDate = params.get("date") ?? "";
  const date =
    isISODate(rawDate) && rawDate >= todayISO && rawDate <= latestBookableDate(todayISO)
      ? rawDate
      : "";
  const rawTime = params.get("time") ?? "";
  const time = date && SLOT_TIMES.includes(rawTime) ? rawTime : "";

  return { vehicleType, packageSlug, addonSlugs, date, time };
}

const VEHICLE_TYPES_SET = new Set<string>([
  "hatchback",
  "sedan",
  "suv",
  "bike",
  "scooter",
]);

function scrollPageTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function focusField(field: string) {
  const id = FIELD_IDS[field];
  if (!id) return;
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    (el as HTMLElement).focus({ preventScroll: true });
  }
}

function StepHeading({
  number,
  title,
  hint,
}: {
  number: string;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center bg-ink font-mono text-[10px] font-bold text-white">
        {number}
      </span>
      <div>
        <h2 className="font-display text-[1.8rem] font-extrabold uppercase leading-none tracking-[0.015em]">
          {title}
        </h2>
        {hint && <p className="mt-1.5 text-[13px] text-muted">{hint}</p>}
      </div>
    </div>
  );
}

export function BookingFlow({ catalog, todayISO }: BookingFlowProps) {
  const searchParams = useSearchParams();
  const [initial] = useState(() => parseInitialState(catalog, todayISO, searchParams));

  const [step, setStep] = useState<Step>(1);
  const [vehicleType, setVehicleType] = useState<VehicleType>(initial.vehicleType);
  const [packageSlug, setPackageSlug] = useState(initial.packageSlug);
  const [addonSlugs, setAddonSlugs] = useState<string[]>(initial.addonSlugs);

  const [bookingDate, setBookingDate] = useState(initial.date);
  const [slotTime, setSlotTime] = useState(initial.time);
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [initializingDate, setInitializingDate] = useState(false);
  const [findingNext, setFindingNext] = useState(false);
  const [noOpenDay, setNoOpenDay] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const [details, setDetails] = useState<BookingDetailsInput>({
    customerName: "",
    phone: "",
    vehicleNumber: "",
    address: "",
    hasWaterTap: true,
    hasPowerSocket: false,
    paymentMethod: "upi",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [attempted, setAttempted] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [slotConflict, setSlotConflict] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    booking: BookingConfirmation;
    details: BookingDetailsInput;
  } | null>(null);

  const group: VehicleGroup = groupForVehicle(vehicleType);
  const activeGroup = VEHICLE_GROUPS.find((g) => g.group === group) ?? VEHICLE_GROUPS[0];
  const quote: Quote | null = useMemo(
    () => getQuote(catalog, vehicleType, packageSlug, addonSlugs),
    [catalog, vehicleType, packageSlug, addonSlugs],
  );
  const durationMinutes = quote?.durationMinutes ?? 45;
  const availableAddons = addonsForGroup(catalog, group);
  const packages = packagesWithPrice(catalog, vehicleType);
  const dateOptions = generateDateStrip(todayISO);

  const liveValidation = bookingDetailsSchema.safeParse(details);
  const liveErrors: Record<string, string> = liveValidation.success
    ? {}
    : flattenZodErrors(liveValidation.error);

  function errorFor(field: string): string | undefined {
    if (liveErrors[field] && (attempted || touched[field])) return liveErrors[field];
    return serverFieldErrors[field];
  }

  /* Fetch first open date when entering step 2 without a chosen date. */
  useEffect(() => {
    if (step !== 2 || bookingDate) return;
    let cancelled = false;
    setInitializingDate(true);
    fetch(`/api/availability/next?duration=${durationMinutes}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Unable to find next slot");
        return (await res.json()) as { slot: { date: string } | null };
      })
      .then((data) => {
        if (cancelled) return;
        setBookingDate(data.slot?.date ?? todayISO);
      })
      .catch(() => {
        if (!cancelled) setBookingDate(todayISO);
      })
      .finally(() => {
        if (!cancelled) setInitializingDate(false);
      });
    return () => {
      cancelled = true;
    };
  }, [step, bookingDate, durationMinutes, todayISO]);

  /* Live availability for the selected date + current wash duration. */
  useEffect(() => {
    if (step !== 2 || !bookingDate) return;
    const controller = new AbortController();
    setSlotsLoading(true);
    setAvailabilityError(false);
    fetch(`/api/availability?date=${bookingDate}&duration=${durationMinutes}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Unable to load slots");
        return (await res.json()) as AvailabilityResponse;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setAvailability(data);
        setSlotTime((prev) =>
          prev && data.slots.some((slot) => slot.time === prev && slot.available)
            ? prev
            : "",
        );
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name === "AbortError") return;
        setAvailability(null);
        setAvailabilityError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotsLoading(false);
      });
    return () => controller.abort();
  }, [step, bookingDate, durationMinutes, retryTick]);

  function resetSlotForQuoteChange() {
    setSlotTime("");
    setAvailability(null);
    setFormError("");
    setSlotConflict(false);
    setNoOpenDay(false);
  }

  function selectVehicleType(next: VehicleType) {
    if (next === vehicleType) return;
    const nextGroup = groupForVehicle(next);
    setVehicleType(next);
    const nextPackages = packagesWithPrice(catalog, next);
    if (!nextPackages.some((p) => p.slug === packageSlug)) {
      setPackageSlug(
        nextPackages.find((p) => p.slug === "express-foam")?.slug ??
          nextPackages[0]?.slug ??
          "",
      );
    }
    setAddonSlugs((prev) => normalizeAddonSlugs(catalog, nextGroup, prev));
    resetSlotForQuoteChange();
  }

  function selectPackage(nextSlug: string) {
    if (nextSlug === packageSlug) return;
    setPackageSlug(nextSlug);
    resetSlotForQuoteChange();
  }

  function toggleAddon(slug: string) {
    setAddonSlugs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      return normalizeAddonSlugs(catalog, group, next);
    });
    resetSlotForQuoteChange();
  }

  function selectDate(date: string) {
    setBookingDate(date);
    setSlotTime("");
    setNoOpenDay(false);
    setFormError("");
    setSlotConflict(false);
  }

  function selectSlot(time: string) {
    setSlotTime(time);
    setFormError("");
    setSlotConflict(false);
  }

  async function findNextOpenDay() {
    if (!bookingDate || findingNext) return;
    setFindingNext(true);
    setNoOpenDay(false);
    try {
      const from = addDaysISO(bookingDate, 1);
      const res = await fetch(
        `/api/availability/next?duration=${durationMinutes}&from=${from}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error("Unable to find next open day");
      const data = (await res.json()) as { slot: { date: string } | null };
      if (data.slot) {
        selectDate(data.slot.date);
      } else {
        setNoOpenDay(true);
      }
    } catch {
      setAvailabilityError(true);
    } finally {
      setFindingNext(false);
    }
  }

  function updateDetail<K extends keyof BookingDetailsInput>(
    key: K,
    value: BookingDetailsInput[K],
  ) {
    setDetails((prev) => ({ ...prev, [key]: value }));
    setServerFieldErrors({});
    setFormError("");
  }

  function goToStep(target: Step) {
    if (target >= step) return;
    setStep(target);
    scrollPageTop();
  }

  const selectedSlotAvailable = Boolean(
    availability &&
      slotTime &&
      availability.slots.some((slot) => slot.time === slotTime && slot.available) &&
      !slotsLoading,
  );

  const primaryDisabled =
    !quote ||
    (step === 2 &&
      (slotsLoading || initializingDate || !selectedSlotAvailable)) ||
    (step === 3 && submitting);

  async function submitBooking() {
    if (submitting || !quote) return;
    const parsed = bookingDetailsSchema.safeParse(details);
    if (!parsed.success) {
      setAttempted(true);
      const errors = flattenZodErrors(parsed.error);
      const first = Object.keys(errors)[0];
      if (first) focusField(first);
      return;
    }
    if (!bookingDate || !slotTime || !selectedSlotAvailable) {
      setFormError("Please pick an available time slot before confirming.");
      setStep(2);
      scrollPageTop();
      return;
    }

    setSubmitting(true);
    setFormError("");
    setSlotConflict(false);
    setServerFieldErrors({});

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          vehicleType,
          packageSlug,
          bookingDate,
          slotTime,
          addonSlugs: quote.addons.map((addon) => addon.slug),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        booking?: BookingConfirmation;
        error?: { code?: string; message?: string; fields?: Record<string, string> };
      };
      if (res.status === 201 && data.booking) {
        setConfirmed({ booking: data.booking, details: parsed.data });
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", "/book");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }
      if (res.status === 409) {
        setSlotTime("");
        setSlotConflict(true);
        setFormError(
          data.error?.message ?? "That slot was just taken. Please pick another time.",
        );
        return;
      }
      if (data.error?.fields) {
        setAttempted(true);
        setServerFieldErrors(data.error.fields);
        const first = Object.keys(data.error.fields)[0];
        if (first) window.setTimeout(() => focusField(first), 60);
      }
      setFormError(
        data.error?.message ?? "We couldn't save your booking. Please try again.",
      );
    } catch {
      setFormError(
        "We couldn't reach the booking service. Check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function primaryAction() {
    if (primaryDisabled) return;
    if (step === 1) {
      setStep(2);
      scrollPageTop();
      return;
    }
    if (step === 2) {
      if (!selectedSlotAvailable) return;
      setStep(3);
      scrollPageTop();
      return;
    }
    void submitBooking();
  }

  function backAction() {
    if (submitting) return;
    if (step === 3) {
      setStep(2);
      scrollPageTop();
    } else if (step === 2) {
      setStep(1);
      scrollPageTop();
    }
  }

  function pickAnotherSlot() {
    setStep(2);
    setSlotTime("");
    setSlotConflict(false);
    setFormError("");
    scrollPageTop();
  }

  /* ── Confirmed ─────────────────────────────────────────── */
  if (confirmed) {
    return <ConfirmationView booking={confirmed.booking} details={confirmed.details} />;
  }

  /* ── Catalog not ready ─────────────────────────────────── */
  if (!quote || packages.length === 0) {
    return (
      <section className="bg-smoke py-16 sm:py-20">
        <div className="wrap">
          <div className="mx-auto max-w-lg border border-line bg-white p-8 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center bg-ink text-white">
              <Calendar size={22} />
            </span>
            <h1 className="mt-5 font-display text-3xl font-extrabold uppercase">
              Bookings are paused for a moment.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              We couldn&apos;t load the wash menu right now. Please refresh this page or
              message us on WhatsApp and we&apos;ll slot you in manually.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/services" className="btn btn-primary">
                View services
                <ArrowRight size={17} />
              </Link>
              <a
                href={`https://wa.me/${BUSINESS.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-dark"
              >
                <WhatsApp size={17} />
                WhatsApp us
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const openCount =
    availability?.slots.filter((slot) => slot.available).length ?? 0;
  const selectedSlotLabel = slotTime
    ? (availability?.slots.find((slot) => slot.time === slotTime)?.label ?? null)
    : null;

  const stepTitle =
    step === 1 ? (
      <>
        Build your <span className="text-f1">wash.</span>
      </>
    ) : step === 2 ? (
      <>
        Pick a slot. <span className="text-f1">For real.</span>
      </>
    ) : (
      <>
        Last lap. <span className="text-f1">Almost gleaming.</span>
      </>
    );

  const primaryLabel =
    step === 1 ? "Choose Slot" : step === 2 ? "Add Details" : "Confirm Booking";

  return (
    <>
      {/* Banner + stepper */}
      <section className="relative overflow-hidden border-b border-white/10 bg-carbon-grid text-white">
        <div
          className="pointer-events-none absolute -right-10 -top-12 hidden h-56 w-56 rotate-12 bg-checker opacity-35 lg:block"
          aria-hidden="true"
        />
        <div className="wrap relative flex flex-col gap-6 py-8 sm:py-10 lg:flex-row lg:items-end lg:justify-between lg:py-11">
          <div>
            <p className="eyebrow text-white/55">Book a doorstep wash</p>
            <h1 className="display-xl mt-3 text-[clamp(2.5rem,6vw,4rem)]">{stepTitle}</h1>
          </div>
          <ol className="grid w-full grid-cols-3 gap-2.5 sm:gap-3 lg:w-[420px]">
            {STEP_META.map((item) => {
              const done = item.step < step;
              const current = item.step === step;
              return (
                <li key={item.step}>
                  <button
                    type="button"
                    onClick={() => goToStep(item.step)}
                    disabled={item.step >= step}
                    aria-current={current ? "step" : undefined}
                    className="group w-full text-left disabled:cursor-default"
                  >
                    <span
                      className={`block h-1 w-full transition-colors ${
                        item.step <= step ? "bg-f1" : "bg-white/15"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="mt-2.5 flex items-center gap-2">
                      <span
                        className={`grid h-6 w-6 shrink-0 place-items-center font-mono text-[10px] font-bold ${
                          done
                            ? "bg-f1 text-white"
                            : current
                              ? "bg-white text-ink"
                              : "border border-white/20 text-white/40"
                        }`}
                      >
                        {done ? <Check size={13} strokeWidth={2.6} /> : `0${item.step}`}
                      </span>
                      <span
                        className={`font-display text-[15px] font-bold uppercase tracking-[0.08em] ${
                          current
                            ? "text-white"
                            : done
                              ? "text-white/65 group-hover:text-white"
                              : "text-white/35"
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Wizard */}
      <section className="bg-smoke pb-28 pt-7 sm:pt-9 lg:pb-20">
        <div className="wrap grid gap-7 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            <div className="border border-line bg-white p-5 sm:p-7 lg:p-8">
              {/* ── STEP 1 ─────────────────────────────────── */}
              {step === 1 && (
                <div className="space-y-8">
                  <section>
                    <StepHeading
                      number="01"
                      title="What are we washing?"
                      hint="Pick the category, then the exact vehicle type."
                    />

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {VEHICLE_GROUPS.map((option) => {
                        const selected = option.group === group;
                        const Icon = option.group === "car" ? CarIcon : BikeIcon;
                        return (
                          <button
                            key={option.group}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => selectVehicleType(option.types[0])}
                            className={`flex items-center gap-3 border p-3.5 text-left transition-all sm:gap-4 sm:p-4 ${
                              selected
                                ? "border-f1 bg-[#FFF7F7] shadow-[inset_0_-3px_0_#E10600]"
                                : "border-line bg-white hover:border-ink/35"
                            }`}
                          >
                            <span
                              className={`grid h-11 w-11 shrink-0 place-items-center ${
                                selected ? "bg-f1 text-white" : "bg-smoke text-ink"
                              }`}
                            >
                              <Icon size={24} />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-display text-[1.5rem] font-extrabold uppercase leading-none tracking-[0.02em] sm:text-[1.7rem]">
                                {option.label}
                              </span>
                              <span className="mt-1 block text-[11px] leading-tight text-muted sm:text-[12px]">
                                {option.group === "car"
                                  ? "Hatchback · Sedan · SUV"
                                  : "Bike · Scooter"}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div
                      role="group"
                      aria-label="Vehicle type"
                      className={`mt-3 grid gap-2.5 ${
                        activeGroup.types.length === 3 ? "grid-cols-3" : "grid-cols-2"
                      }`}
                    >
                      {activeGroup.types.map((type) => {
                        const selected = type === vehicleType;
                        return (
                          <button
                            key={type}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => selectVehicleType(type)}
                            className={`border px-3 py-3 text-left transition-all ${
                              selected
                                ? "border-ink bg-ink text-white"
                                : "border-line bg-white text-ink hover:border-ink/40"
                            }`}
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-display text-[1.3rem] font-bold uppercase leading-none tracking-[0.03em] sm:text-[1.4rem]">
                                {VEHICLES[type].label}
                              </span>
                              {selected && <Check size={15} className="shrink-0 text-f1-bright" />}
                            </span>
                            <span
                              className={`mt-1.5 block text-[10.5px] leading-tight sm:text-[11.5px] ${
                                selected ? "text-white/55" : "text-muted"
                              }`}
                            >
                              {VEHICLES[type].hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="border-t border-line pt-7">
                    <StepHeading
                      number="02"
                      title="Choose your package"
                      hint={`Prices shown for a ${VEHICLES[vehicleType].label}. Tap a package to see what's included.`}
                    />

                    <div className="mt-4 space-y-3" role="radiogroup" aria-label="Wash package">
                      {packages.map((pkg) => {
                        const selected = pkg.slug === packageSlug;
                        const features = pkg.features[group] ?? [];
                        return (
                          <button
                            key={pkg.slug}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => selectPackage(pkg.slug)}
                            className={`block w-full border p-4 text-left transition-all sm:p-5 ${
                              selected
                                ? "border-f1 bg-[#FFF8F8] shadow-[inset_4px_0_0_#E10600]"
                                : "border-line bg-white hover:border-ink/35"
                            }`}
                          >
                            <span className="flex items-start justify-between gap-3 sm:gap-5">
                              <span className="flex min-w-0 items-start gap-3">
                                <span
                                  className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                                    selected ? "border-f1" : "border-[#C4C4C4]"
                                  }`}
                                  aria-hidden="true"
                                >
                                  {selected && <span className="h-2.5 w-2.5 rounded-full bg-f1" />}
                                </span>
                                <span className="min-w-0">
                                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                                    <span className="font-display text-[1.65rem] font-extrabold uppercase leading-none tracking-[0.015em] sm:text-[1.8rem]">
                                      {pkg.name}
                                    </span>
                                    {pkg.badge && (
                                      <span
                                        className={`px-2 py-0.5 font-display text-[11px] font-bold uppercase leading-tight tracking-[0.1em] ${
                                          pkg.badge === "Most booked"
                                            ? "bg-f1 text-white"
                                            : "bg-ink text-white"
                                        }`}
                                      >
                                        {pkg.badge}
                                      </span>
                                    )}
                                  </span>
                                  <span className="mt-1.5 block text-[13px] font-medium text-muted">
                                    {pkg.tagline}
                                  </span>
                                </span>
                              </span>
                              <span className="shrink-0 text-right">
                                <span className="block font-display text-[2rem] font-black leading-none sm:text-[2.25rem]">
                                  {formatRupees(pkg.price)}
                                </span>
                                <span className="mt-1.5 flex items-center justify-end gap-1 text-[12px] font-medium text-muted">
                                  <Clock size={12} />
                                  {formatDuration(pkg.durationMinutes)}
                                </span>
                              </span>
                            </span>

                            {selected && (
                              <span className="mt-4 block border-t border-f1/15 pt-3.5">
                                <span className="block text-sm leading-relaxed text-muted">
                                  {pkg.description}
                                </span>
                                <span className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                                  {features.map((feature) => (
                                    <span
                                      key={feature}
                                      className="flex items-start gap-2 text-[13px] leading-snug text-ink/80"
                                    >
                                      <Check size={14} className="mt-0.5 shrink-0 text-f1" />
                                      {feature}
                                    </span>
                                  ))}
                                </span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="border-t border-line pt-7">
                    <StepHeading
                      number="03"
                      title="Add a little extra"
                      hint="Optional. Adding an extra updates your total and wash duration."
                    />

                    {availableAddons.length === 0 ? (
                      <p className="mt-4 border border-line bg-smoke p-4 text-sm text-muted">
                        No add-ons are available right now.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-2.5">
                        {availableAddons.map((addon) => {
                          const selected = addonSlugs.includes(addon.slug);
                          return (
                            <button
                              key={addon.slug}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleAddon(addon.slug)}
                              className={`flex w-full items-start gap-3 border p-4 text-left transition-all ${
                                selected
                                  ? "border-f1 bg-[#FFF8F8]"
                                  : "border-line bg-white hover:border-ink/35"
                              }`}
                            >
                              <span
                                className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center border ${
                                  selected
                                    ? "border-f1 bg-f1 text-white"
                                    : "border-[#C4C4C4] bg-white"
                                }`}
                                aria-hidden="true"
                              >
                                {selected && <Check size={13} strokeWidth={3} />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                  <span className="font-display text-[1.35rem] font-bold uppercase leading-none tracking-[0.02em]">
                                    {addon.name}
                                  </span>
                                  <span className="shrink-0 font-display text-[1.25rem] font-extrabold leading-none text-f1">
                                    +{formatRupees(addon.price)}{" "}
                                    <span className="font-sans text-[11px] font-medium text-muted">
                                      · +{formatDuration(addon.durationMinutes)}
                                    </span>
                                  </span>
                                </span>
                                <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">
                                  {addon.description}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* ── STEP 2 ─────────────────────────────────── */}
              {step === 2 && (
                <div>
                  <StepHeading
                    number="01"
                    title="Pick a date"
                    hint="Live slots for the next 14 days."
                  />

                  <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
                    {dateOptions.map((date) => {
                      const selected = date === bookingDate;
                      return (
                        <button
                          key={date}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => selectDate(date)}
                          className={`flex w-[72px] shrink-0 flex-col items-center border px-2 py-3 transition-all ${
                            selected
                              ? "border-f1 bg-f1 text-white shadow-[0_8px_20px_rgba(225,6,0,0.22)]"
                              : "border-line bg-white text-ink hover:border-ink/40"
                          }`}
                        >
                          <span
                            className={`text-[10px] font-bold uppercase leading-none tracking-[0.06em] ${
                              selected ? "text-white/80" : "text-muted"
                            }`}
                          >
                            {dateStripLabel(date, todayISO)}
                          </span>
                          <span className="mt-1.5 font-display text-[1.9rem] font-black leading-none">
                            {date.slice(8, 10)}
                          </span>
                          <span
                            className={`mt-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] ${
                              selected ? "text-white/80" : "text-muted"
                            }`}
                          >
                            {formatMonthShort(date)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-7 border-t border-line pt-7">
                    <StepHeading
                      number="02"
                      title="Pick a time"
                      hint={
                        bookingDate
                          ? formatDateLong(bookingDate)
                          : "Finding the next open day…"
                      }
                    />

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] font-medium text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-3 w-3 border border-line bg-white" aria-hidden="true" />
                          Available
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-3 w-3 bg-f1" aria-hidden="true" />
                          Selected
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-3 w-3 bg-fog" aria-hidden="true" />
                          Unavailable
                        </span>
                      </div>
                      {availability && !slotsLoading && !availabilityError && (
                        <p className="text-[12px] font-medium text-muted">
                          {openCount} of {availability.slots.length} slots open
                        </p>
                      )}
                    </div>

                    {initializingDate || slotsLoading ? (
                      <div
                        className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4"
                        aria-busy="true"
                        aria-label="Loading available slots"
                      >
                        {Array.from({ length: 12 }).map((_, index) => (
                          <div key={index} className="skeleton h-[52px] border border-line" />
                        ))}
                      </div>
                    ) : availabilityError ? (
                      <div className="mt-4 border border-line bg-smoke p-6 text-center">
                        <p className="font-display text-[1.5rem] font-bold uppercase">
                          Slots didn&apos;t load.
                        </p>
                        <p className="mt-1.5 text-sm text-muted">
                          Check your connection and try again — your selection is safe.
                        </p>
                        <button
                          type="button"
                          onClick={() => setRetryTick((n) => n + 1)}
                          className="btn btn-outline-dark btn-sm mt-4"
                        >
                          Try again
                        </button>
                      </div>
                    ) : availability ? (
                      availability.slots.some((slot) => slot.available) ? (
                        <div
                          role="group"
                          aria-label="Available time slots"
                          className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4"
                        >
                          {availability.slots.map((slot) => {
                            const selected = slot.time === slotTime;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={!slot.available}
                                aria-pressed={selected}
                                aria-label={
                                  slot.available
                                    ? `${slot.label}${selected ? ", selected" : ""}`
                                    : `${slot.label} — unavailable: ${REASON_TEXT[slot.reason ?? "blocked"]}`
                                }
                                title={
                                  slot.available
                                    ? undefined
                                    : REASON_TEXT[slot.reason ?? "blocked"]
                                }
                                onClick={() => selectSlot(slot.time)}
                                className={`flex min-h-[52px] items-center justify-center gap-2 border px-2 font-display text-[1.3rem] font-bold uppercase leading-none tracking-[0.04em] transition-all ${
                                  selected
                                    ? "border-f1 bg-f1 text-white shadow-[0_8px_20px_rgba(225,6,0,0.22)]"
                                    : slot.available
                                      ? "border-line bg-white text-ink hover:border-f1 hover:text-f1"
                                      : "cursor-not-allowed border-transparent bg-fog text-muted/45"
                                }`}
                              >
                                {slot.label}
                                {selected && <Check size={16} />}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-4 border border-line bg-smoke p-6 text-center">
                          <span className="mx-auto grid h-11 w-11 place-items-center bg-ink text-white">
                            <Ban size={21} />
                          </span>
                          <p className="mt-4 font-display text-[1.65rem] font-extrabold uppercase leading-none tracking-[0.01em]">
                            No open slots on this date.
                          </p>
                          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
                            {availability.dayBlocked
                              ? "The operator is unavailable on this date. Try another date from the strip above."
                              : availability.slots.every((slot) => slot.reason === "past")
                                ? `Today's remaining slots need at least ${BOOKING_LEAD_MINUTES} minutes' notice. Try the next open day.`
                                : "Every slot is already booked, blocked off or inside the 30-minute travel buffer."}
                          </p>
                          <button
                            type="button"
                            onClick={() => void findNextOpenDay()}
                            disabled={findingNext}
                            className="btn btn-primary btn-sm mt-5"
                          >
                            {findingNext ? (
                              <>
                                <Spinner size={15} />
                                Checking…
                              </>
                            ) : (
                              <>
                                Find next open day
                                <ArrowRight size={15} />
                              </>
                            )}
                          </button>
                          {noOpenDay && (
                            <p className="mx-auto mt-3 max-w-sm text-[13px] font-medium text-ink">
                              Nothing open in the next 14 days. Message us on WhatsApp and
                              we&apos;ll try to squeeze you in.
                            </p>
                          )}
                        </div>
                      )
                    ) : null}

                    <p className="mt-4 flex items-start gap-2.5 border-t border-line pt-4 text-[12.5px] leading-relaxed text-muted">
                      <Info size={15} className="mt-0.5 shrink-0 text-f1" />
                      Already-booked slots and a {TRAVEL_BUFFER_MINUTES}-minute travel buffer
                      around every wash are blocked automatically. Same-day bookings need at
                      least {BOOKING_LEAD_MINUTES} minutes&apos; notice.
                    </p>
                  </div>
                </div>
              )}

              {/* ── STEP 3 ─────────────────────────────────── */}
              {step === 3 && (
                <form
                  id="booking-details-form"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submitBooking();
                  }}
                >
                  {formError && (
                    <div
                      role="alert"
                      className="mb-7 border border-f1/30 bg-[#FFF5F5] p-4 text-sm text-ink"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-f1 text-white">
                          <span className="text-[12px] font-bold leading-none">!</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold leading-snug">{formError}</p>
                          {slotConflict && (
                            <button
                              type="button"
                              onClick={pickAnotherSlot}
                              className="btn btn-dark btn-sm mt-3"
                            >
                              Pick another slot
                              <ArrowRight size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <section>
                    <StepHeading
                      number="01"
                      title="Who's at the door?"
                      hint="We only use these details to coordinate this wash."
                    />

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="booking-name" className="field-label">
                          Full name
                        </label>
                        <input
                          id="booking-name"
                          name="name"
                          type="text"
                          className="field"
                          value={details.customerName}
                          onChange={(event) =>
                            updateDetail("customerName", event.target.value)
                          }
                          onBlur={() => setTouched((prev) => ({ ...prev, customerName: true }))}
                          placeholder="e.g. Aravind Kumar"
                          autoComplete="name"
                          maxLength={70}
                          aria-invalid={Boolean(errorFor("customerName"))}
                          aria-describedby={
                            errorFor("customerName") ? "booking-name-error" : undefined
                          }
                        />
                        {errorFor("customerName") && (
                          <p id="booking-name-error" className="mt-1.5 text-[13px] font-medium text-f1">
                            {errorFor("customerName")}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="booking-phone" className="field-label">
                          Phone / WhatsApp number
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center border-r border-line px-3 text-sm font-semibold text-ink/65">
                            +91
                          </span>
                          <input
                            id="booking-phone"
                            name="phone"
                            type="tel"
                            inputMode="numeric"
                            className="field"
                            style={{ paddingLeft: "4.35rem" }}
                            value={details.phone}
                            onChange={(event) =>
                              updateDetail(
                                "phone",
                                event.target.value.replace(/\D/g, "").slice(0, 10),
                              )
                            }
                            onBlur={() => setTouched((prev) => ({ ...prev, phone: true }))}
                            placeholder="98765 43210"
                            autoComplete="tel-national"
                            maxLength={10}
                            aria-invalid={Boolean(errorFor("phone"))}
                            aria-describedby={
                              errorFor("phone") ? "booking-phone-error" : undefined
                            }
                          />
                        </div>
                        {errorFor("phone") ? (
                          <p id="booking-phone-error" className="mt-1.5 text-[13px] font-medium text-f1">
                            {errorFor("phone")}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-[12px] text-muted">
                            For arrival updates on call or WhatsApp.
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="booking-vehicle" className="field-label">
                          Vehicle number
                        </label>
                        <input
                          id="booking-vehicle"
                          name="vehicleNumber"
                          type="text"
                          className="field uppercase"
                          value={details.vehicleNumber}
                          onChange={(event) =>
                            updateDetail(
                              "vehicleNumber",
                              event.target.value
                                .toUpperCase()
                                .replace(/[^A-Z0-9 -]/g, "")
                                .slice(0, 16),
                            )
                          }
                          onBlur={() => setTouched((prev) => ({ ...prev, vehicleNumber: true }))}
                          placeholder="TN 09 AB 1234"
                          autoComplete="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          aria-invalid={Boolean(errorFor("vehicleNumber"))}
                          aria-describedby={
                            errorFor("vehicleNumber") ? "booking-vehicle-error" : undefined
                          }
                        />
                        {errorFor("vehicleNumber") && (
                          <p id="booking-vehicle-error" className="mt-1.5 text-[13px] font-medium text-f1">
                            {errorFor("vehicleNumber")}
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="booking-address" className="field-label">
                          Apartment / street address in Velachery
                        </label>
                        <textarea
                          id="booking-address"
                          name="address"
                          className="field"
                          rows={3}
                          value={details.address}
                          onChange={(event) => updateDetail("address", event.target.value)}
                          onBlur={() => setTouched((prev) => ({ ...prev, address: true }))}
                          placeholder="Flat / door no, street, landmark, Velachery, Chennai"
                          autoComplete="street-address"
                          maxLength={240}
                          aria-invalid={Boolean(errorFor("address"))}
                          aria-describedby={
                            errorFor("address") ? "booking-address-error" : undefined
                          }
                        />
                        {errorFor("address") ? (
                          <p id="booking-address-error" className="mt-1.5 text-[13px] font-medium text-f1">
                            {errorFor("address")}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-[12px] text-muted">
                            Doorstep service across Velachery. Add a landmark if it helps us
                            find you faster.
                          </p>
                        )}
                      </div>
                    </div>
                  </section>

                  <section className="mt-7 border-t border-line pt-7">
                    <StepHeading
                      number="02"
                      title="Water & power at your spot"
                      hint="This helps the operator arrive prepared."
                    />

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={details.hasWaterTap}
                        onClick={() => updateDetail("hasWaterTap", !details.hasWaterTap)}
                        className={`flex items-start justify-between gap-4 border p-4 text-left transition-all ${
                          details.hasWaterTap
                            ? "border-ink bg-white"
                            : "border-line bg-smoke"
                        }`}
                      >
                        <span className="flex items-start gap-3">
                          <span
                            className={`grid h-10 w-10 shrink-0 place-items-center ${
                              details.hasWaterTap
                                ? "bg-f1 text-white"
                                : "bg-white text-ink/60"
                            }`}
                          >
                            <Droplet size={20} />
                          </span>
                          <span>
                            <span className="block text-[15px] font-semibold">
                              Water tap available?
                            </span>
                            <span className="mt-1 block text-[12px] leading-relaxed text-muted">
                              {details.hasWaterTap
                                ? "Great — a regular foam wash is good to go."
                                : addonSlugs.includes("waterless-wash")
                                  ? "No tap? No problem — Waterless Wash is in your booking."
                                  : "No tap selected. Add Waterless Wash in step 1, or we'll carry a limited 20L reserve."}
                            </span>
                          </span>
                        </span>
                        <span
                          className={`relative mt-1 h-6 w-11 shrink-0 border transition-colors ${
                            details.hasWaterTap ? "border-f1 bg-f1" : "border-line bg-white"
                          }`}
                          aria-hidden="true"
                        >
                          <span
                            className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 bg-white shadow-sm transition-all ${
                              details.hasWaterTap
                                ? "left-[22px]"
                                : "left-1 bg-ink/25"
                            }`}
                          />
                        </span>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={details.hasPowerSocket}
                        onClick={() =>
                          updateDetail("hasPowerSocket", !details.hasPowerSocket)
                        }
                        className={`flex items-start justify-between gap-4 border p-4 text-left transition-all ${
                          details.hasPowerSocket
                            ? "border-ink bg-white"
                            : "border-line bg-smoke"
                        }`}
                      >
                        <span className="flex items-start gap-3">
                          <span
                            className={`grid h-10 w-10 shrink-0 place-items-center ${
                              details.hasPowerSocket
                                ? "bg-f1 text-white"
                                : "bg-white text-ink/60"
                            }`}
                          >
                            <Plug size={20} />
                          </span>
                          <span>
                            <span className="block text-[15px] font-semibold">
                              Power socket available?
                            </span>
                            <span className="mt-1 block text-[12px] leading-relaxed text-muted">
                              {details.hasPowerSocket
                                ? "Handy for extra detailing tools."
                                : "No socket? Fine — our kit runs on battery."}
                            </span>
                          </span>
                        </span>
                        <span
                          className={`relative mt-1 h-6 w-11 shrink-0 border transition-colors ${
                            details.hasPowerSocket ? "border-f1 bg-f1" : "border-line bg-white"
                          }`}
                          aria-hidden="true"
                        >
                          <span
                            className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 bg-white shadow-sm transition-all ${
                              details.hasPowerSocket
                                ? "left-[22px]"
                                : "left-1 bg-ink/25"
                            }`}
                          />
                        </span>
                      </button>
                    </div>
                  </section>

                  <section className="mt-7 border-t border-line pt-7">
                    <StepHeading
                      number="03"
                      title="How would you like to pay?"
                      hint="No prepayment. Pay only after you've seen the finish."
                    />

                    <div
                      role="radiogroup"
                      aria-label="Payment method"
                      className="mt-4 grid grid-cols-2 gap-3"
                    >
                      {(
                        [
                          {
                            value: "upi",
                            title: "UPI",
                            sub: "GPay, PhonePe, Paytm",
                            icon: Smartphone,
                          },
                          {
                            value: "cash",
                            title: "Cash",
                            sub: "Pay at your door",
                            icon: Wallet,
                          },
                        ] as const
                      ).map((option) => {
                        const selected = details.paymentMethod === option.value;
                        const Icon = option.icon;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => updateDetail("paymentMethod", option.value)}
                            className={`flex items-start gap-3 border p-4 text-left transition-all ${
                              selected
                                ? "border-f1 bg-[#FFF7F7] shadow-[inset_0_-3px_0_#E10600]"
                                : "border-line bg-white hover:border-ink/35"
                            }`}
                          >
                            <span
                              className={`grid h-10 w-10 shrink-0 place-items-center ${
                                selected ? "bg-f1 text-white" : "bg-smoke text-ink"
                              }`}
                            >
                              <Icon size={20} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2">
                                <span className="font-display text-[1.45rem] font-extrabold uppercase leading-none tracking-[0.03em]">
                                  {option.title}
                                </span>
                                <span
                                  className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${
                                    selected ? "border-f1" : "border-[#C4C4C4]"
                                  }`}
                                  aria-hidden="true"
                                >
                                  {selected && <span className="h-2 w-2 rounded-full bg-f1" />}
                                </span>
                              </span>
                              <span className="mt-1.5 block text-[12px] leading-snug text-muted">
                                {option.sub}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-muted">
                      <Shield size={15} className="mt-0.5 shrink-0 text-f1" />
                      {details.paymentMethod === "upi"
                        ? "Pay after the wash. Your UPI ID and a copy button appear on the confirmation screen."
                        : "Keep the exact amount handy. A UPI ID is also shown on the confirmation if you change your mind."}
                    </p>
                  </section>
                </form>
              )}

              {/* Inline nav (desktop) */}
              <div className="mt-8 hidden items-center justify-between gap-4 border-t border-line pt-6 lg:flex">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={backAction}
                    disabled={submitting}
                    className="btn btn-ghost-dark btn-sm !px-2"
                  >
                    <ArrowLeft size={17} />
                    Back
                  </button>
                ) : (
                  <span className="text-[13px] text-muted">
                    No account needed. Takes under a minute.
                  </span>
                )}
                {step < 3 ? (
                  <button
                    type="button"
                    onClick={primaryAction}
                    disabled={primaryDisabled}
                    className="btn btn-primary btn-lg min-w-[210px]"
                  >
                    {primaryLabel}
                    <ArrowRight size={18} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="booking-details-form"
                    disabled={primaryDisabled}
                    className="btn btn-primary btn-lg min-w-[230px]"
                  >
                    {submitting ? (
                      <>
                        <Spinner size={17} />
                        Reserving…
                      </>
                    ) : (
                      <>
                        Confirm Booking
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Desktop summary */}
          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-[92px]">
              <BookingSummaryCard
                quote={quote}
                bookingDate={bookingDate}
                slotTime={selectedSlotLabel ? slotTime : ""}
              />
              <div className="mt-4 flex items-start gap-2.5 px-1 text-[12.5px] leading-relaxed text-muted">
                <Shield size={15} className="mt-0.5 shrink-0 text-f1" />
                <p>
                  Your slot is reserved only after you confirm. If it gets taken in the
                  meantime, we&apos;ll ask you to pick another — never charge you.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Mobile sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/97 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 text-white shadow-[0_-12px_36px_rgba(0,0,0,0.3)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={backAction}
                  disabled={submitting}
                  aria-label="Go back"
                  className="grid h-9 w-9 shrink-0 place-items-center border border-white/15 text-white/80 disabled:opacity-40"
                >
                  <ArrowLeft size={17} />
                </button>
              )}
              <div className="min-w-0">
                <p className="truncate font-mono text-[9px] uppercase tracking-[0.16em] text-white/45">
                  {quote.packageName}
                </p>
                <p className="mt-0.5 flex items-baseline gap-1.5">
                  <span className="font-display text-[1.85rem] font-black leading-none">
                    {formatRupees(quote.total)}
                  </span>
                  <span className="text-[11px] font-medium text-white/55">
                    · {formatDuration(quote.durationMinutes)}
                  </span>
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={primaryAction}
            disabled={primaryDisabled}
            className="btn btn-primary btn-sm min-w-[142px] shrink-0"
          >
            {step === 3 && submitting ? (
              <>
                <Spinner size={15} />
                Reserving…
              </>
            ) : (
              <>
                {primaryLabel}
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
}
