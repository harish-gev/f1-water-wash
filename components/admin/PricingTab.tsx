"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  Check,
  Clock,
  IndianRupee,
  Info,
  Sliders,
  Spinner,
} from "@/components/ui/Icons";
import type { Notify } from "@/components/admin/types";
import { formatRupees, vehicleTypeLabel } from "@/lib/config";
import { appliesToLabel } from "@/lib/pricing";
import type { AdminDashboardData, Catalog, VehicleType } from "@/lib/types";
import { VEHICLE_TYPES } from "@/lib/types";
import { VEHICLES } from "@/lib/vehicles";

interface PricingTabProps {
  data: AdminDashboardData;
  notify: Notify;
}

interface PriceRowDraft {
  price: string;
  duration: string;
}

interface AddonRowDraft {
  price: string;
  duration: string;
  active: boolean;
}

interface PricingDraft {
  packages: Record<string, Partial<Record<VehicleType, PriceRowDraft>>>;
  addons: Record<string, AddonRowDraft>;
}

function buildDraft(catalog: Catalog): PricingDraft {
  const packages: PricingDraft["packages"] = {};
  for (const pkg of catalog.packages) {
    const rows: Partial<Record<VehicleType, PriceRowDraft>> = {};
    for (const vehicleType of VEHICLE_TYPES) {
      const info = pkg.prices[vehicleType];
      rows[vehicleType] = {
        price: info ? String(info.price) : "",
        duration: info ? String(info.durationMinutes) : "",
      };
    }
    packages[pkg.slug] = rows;
  }
  const addons: PricingDraft["addons"] = {};
  for (const addon of catalog.addons) {
    addons[addon.slug] = {
      price: String(addon.price),
      duration: String(addon.durationMinutes),
      active: addon.active,
    };
  }
  return { packages, addons };
}

function cloneDraft(draft: PricingDraft): PricingDraft {
  return JSON.parse(JSON.stringify(draft)) as PricingDraft;
}

function digitsOnly(value: string, maxLength = 6): string {
  return value.replace(/[^\d]/g, "").slice(0, maxLength);
}

export function PricingTab({ data, notify }: PricingTabProps) {
  const router = useRouter();
  const baseline = useMemo(() => buildDraft(data.catalog), [data.catalog]);
  const [draft, setDraft] = useState<PricingDraft>(() => cloneDraft(baseline));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setDraft(cloneDraft(baseline));
    setFormError("");
  }, [baseline]);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(baseline),
    [draft, baseline],
  );

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const packages = useMemo(
    () => data.catalog.packages.slice().sort((a, b) => a.sortOrder - b.sortOrder),
    [data.catalog.packages],
  );
  const addons = useMemo(
    () => data.catalog.addons.slice().sort((a, b) => a.sortOrder - b.sortOrder),
    [data.catalog.addons],
  );

  function setPackagePrice(
    slug: string,
    vehicleType: VehicleType,
    field: keyof PriceRowDraft,
    value: string,
  ) {
    setDraft((prev) => {
      const next = cloneDraft(prev);
      const row = next.packages[slug]?.[vehicleType] ?? { price: "", duration: "" };
      row[field] = digitsOnly(value, field === "duration" ? 3 : 6);
      next.packages[slug] = { ...next.packages[slug], [vehicleType]: row };
      return next;
    });
    setFormError("");
  }

  function setAddonField(
    slug: string,
    field: "price" | "duration" | "active",
    value: string | boolean,
  ) {
    setDraft((prev) => {
      const next = cloneDraft(prev);
      const row = next.addons[slug] ?? { price: "", duration: "", active: false };
      if (field === "active") {
        row.active = Boolean(value);
      } else {
        row[field] = digitsOnly(String(value), field === "duration" ? 3 : 6);
      }
      next.addons[slug] = row;
      return next;
    });
    setFormError("");
  }

  function validate(): { error: string } | { packages: unknown[]; addons: unknown[] } {
    const packageRows: Array<{
      slug: string;
      vehicleType: VehicleType;
      price: number;
      durationMinutes: number;
    }> = [];

    for (const pkg of packages) {
      for (const vehicleType of VEHICLE_TYPES) {
        const row = draft.packages[pkg.slug]?.[vehicleType];
        const label = `${pkg.name} · ${vehicleTypeLabel(vehicleType)}`;
        if (!row || !/^\d+$/.test(row.price)) {
          return { error: `Enter a price for ${label}.` };
        }
        const price = Number(row.price);
        if (price > 100000) return { error: `Price for ${label} is too high.` };
        if (!row.duration || !/^\d+$/.test(row.duration)) {
          return { error: `Enter a wash duration for ${label}.` };
        }
        const durationMinutes = Number(row.duration);
        if (durationMinutes < 15 || durationMinutes > 180) {
          return { error: `Duration for ${label} must be between 15 and 180 minutes.` };
        }
        packageRows.push({ slug: pkg.slug, vehicleType, price, durationMinutes });
      }
    }

    const addonRows: Array<{
      slug: string;
      price: number;
      durationMinutes: number;
      active: boolean;
    }> = [];
    for (const addon of addons) {
      const row = draft.addons[addon.slug];
      if (!row || !/^\d+$/.test(row.price)) {
        return { error: `Enter a price for ${addon.name}.` };
      }
      if (!row.duration || !/^\d+$/.test(row.duration)) {
        return { error: `Enter a duration for ${addon.name}.` };
      }
      const price = Number(row.price);
      const durationMinutes = Number(row.duration);
      if (price > 100000) return { error: `Price for ${addon.name} is too high.` };
      if (durationMinutes > 120) {
        return { error: `Duration for ${addon.name} must be 120 minutes or less.` };
      }
      addonRows.push({ slug: addon.slug, price, durationMinutes, active: row.active });
    }

    return { packages: packageRows, addons: addonRows };
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !dirty) return;
    setFormError("");
    const result = validate();
    if ("error" in result) {
      setFormError(result.error);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string; fields?: Record<string, string> };
      };
      if (res.status === 401) {
        notify("Session expired. Please sign in again.", "error");
        router.replace("/admin-login");
        router.refresh();
        return;
      }
      if (!res.ok) {
        const firstField = body.error?.fields ? Object.values(body.error.fields)[0] : "";
        setFormError(firstField || body.error?.message || "Couldn't save pricing.");
        return;
      }
      notify("Pricing updated. New bookings use these rates.");
      router.refresh();
    } catch {
      setFormError("Network error. Pricing wasn't saved — please try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setDraft(cloneDraft(baseline));
    setFormError("");
  }

  return (
    <form onSubmit={handleSave} noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow text-f1">Pricing</p>
          <h2 className="mt-3 font-display text-[clamp(2rem,4vw,2.8rem)] font-extrabold uppercase leading-none tracking-[0.01em]">
            The price board is yours.
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-muted">
          Update package rates, durations and add-ons. Changes go live on the website as
          soon as you save.
        </p>
      </div>

      {/* Packages */}
      <div className="mt-7 space-y-4">
        {packages.map((pkg, index) => (
          <section key={pkg.slug} className="overflow-hidden border border-line bg-white">
            <div className="h-1 bg-f1" aria-hidden="true" />
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex items-start gap-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center bg-ink font-mono text-[11px] font-bold text-white">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-[1.8rem] font-extrabold uppercase leading-none tracking-[0.015em]">
                    {pkg.name}
                  </h3>
                  <p className="mt-1 text-[13px] text-muted">{pkg.tagline}</p>
                </div>
              </div>
              <span className="border border-line bg-smoke px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                {pkg.slug}
              </span>
            </div>

            <div className="grid gap-2.5 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-5">
              {VEHICLE_TYPES.map((vehicleType) => {
                const row = draft.packages[pkg.slug]?.[vehicleType] ?? {
                  price: "",
                  duration: "",
                };
                const meta = VEHICLES[vehicleType];
                return (
                  <div
                    key={vehicleType}
                    className="border border-line bg-smoke/70 p-3"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-display text-[1.25rem] font-extrabold uppercase leading-none tracking-[0.02em]">
                        {meta.label}
                      </p>
                      <p className="truncate text-[10.5px] text-muted">
                        {meta.shortHint.split(",")[0]}
                      </p>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor={`price-${pkg.slug}-${vehicleType}`}
                          className="mb-1 block text-[10px] font-bold uppercase tracking-[0.08em] text-muted"
                        >
                          Price ₹
                        </label>
                        <input
                          id={`price-${pkg.slug}-${vehicleType}`}
                          type="text"
                          inputMode="numeric"
                          value={row.price}
                          onChange={(event) =>
                            setPackagePrice(pkg.slug, vehicleType, "price", event.target.value)
                          }
                          className="field !min-h-[40px] !px-2.5 !py-1.5 !text-[15px] !font-semibold"
                          aria-label={`${pkg.name} price for ${meta.label} in rupees`}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`duration-${pkg.slug}-${vehicleType}`}
                          className="mb-1 block text-[10px] font-bold uppercase tracking-[0.08em] text-muted"
                        >
                          Mins
                        </label>
                        <input
                          id={`duration-${pkg.slug}-${vehicleType}`}
                          type="text"
                          inputMode="numeric"
                          value={row.duration}
                          onChange={(event) =>
                            setPackagePrice(
                              pkg.slug,
                              vehicleType,
                              "duration",
                              event.target.value,
                            )
                          }
                          className="field !min-h-[40px] !px-2.5 !py-1.5 !text-[15px] !font-semibold"
                          aria-label={`${pkg.name} duration for ${meta.label} in minutes`}
                        />
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-muted">
                      Customers see{" "}
                      <span className="font-semibold text-ink">
                        {row.price ? formatRupees(Number(row.price)) : "—"}
                      </span>{" "}
                      ·{" "}
                      <span className="font-semibold text-ink">
                        {row.duration ? `${row.duration} min` : "—"}
                      </span>
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Add-ons */}
      <section className="mt-6 overflow-hidden border border-line bg-white">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-f1">
              Optional extras
            </p>
            <h3 className="mt-1.5 font-display text-[1.8rem] font-extrabold uppercase leading-none tracking-[0.015em]">
              Add-ons
            </h3>
          </div>
          <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">
            Toggling an add-on off hides it from the booking flow and pricing page. Past
            bookings keep their original add-ons.
          </p>
        </div>

        <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-2">
          {addons.map((addon) => {
            const row = draft.addons[addon.slug] ?? {
              price: "",
              duration: "",
              active: false,
            };
            return (
              <div
                key={addon.slug}
                className={`border p-4 transition-colors ${
                  row.active ? "border-line bg-white" : "border-dashed border-line bg-smoke"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="font-display text-[1.5rem] font-extrabold uppercase leading-none tracking-[0.02em]">
                      {addon.name}
                    </h4>
                    <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                      {appliesToLabel(addon.appliesTo)} · {addon.slug}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-1 font-display text-[11px] font-bold uppercase leading-none tracking-[0.1em] ${
                      row.active ? "bg-ink text-white" : "bg-white text-muted"
                    }`}
                  >
                    {row.active ? "Active" : "Hidden"}
                  </span>
                </div>
                <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
                  {addon.description}
                </p>

                <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4">
                  <div className="grid w-full grid-cols-2 gap-2 sm:w-[230px]">
                    <div>
                      <label
                        htmlFor={`addon-price-${addon.slug}`}
                        className="mb-1 block text-[10px] font-bold uppercase tracking-[0.08em] text-muted"
                      >
                        Price ₹
                      </label>
                      <input
                        id={`addon-price-${addon.slug}`}
                        type="text"
                        inputMode="numeric"
                        value={row.price}
                        onChange={(event) =>
                          setAddonField(addon.slug, "price", event.target.value)
                        }
                        className="field !min-h-[40px] !px-2.5 !py-1.5 !text-[15px] !font-semibold"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`addon-duration-${addon.slug}`}
                        className="mb-1 block text-[10px] font-bold uppercase tracking-[0.08em] text-muted"
                      >
                        Mins
                      </label>
                      <input
                        id={`addon-duration-${addon.slug}`}
                        type="text"
                        inputMode="numeric"
                        value={row.duration}
                        onChange={(event) =>
                          setAddonField(addon.slug, "duration", event.target.value)
                        }
                        className="field !min-h-[40px] !px-2.5 !py-1.5 !text-[15px] !font-semibold"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.active}
                    onClick={() => setAddonField(addon.slug, "active", !row.active)}
                    className={`inline-flex h-10 items-center gap-2.5 border px-3 text-[13px] font-semibold transition-colors ${
                      row.active
                        ? "border-f1 bg-[#FFF7F7] text-ink"
                        : "border-line bg-white text-muted"
                    }`}
                  >
                    <span
                      className={`relative h-5 w-9 shrink-0 border transition-colors ${
                        row.active ? "border-f1 bg-f1" : "border-line bg-smoke"
                      }`}
                      aria-hidden="true"
                    >
                      <span
                        className={`absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 bg-white shadow-sm transition-all ${
                          row.active ? "left-[18px]" : "left-0.5 bg-ink/25"
                        }`}
                      />
                    </span>
                    {row.active ? "Shown to customers" : "Hidden"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-4 flex items-start gap-2.5 border border-line bg-white px-4 py-3.5 text-[12.5px] leading-relaxed text-muted">
        <Info size={15} className="mt-0.5 shrink-0 text-f1" />
        Price and duration are always recalculated on the server at booking time — these
        fields only configure what customers see and what new quotes use. Existing
        bookings keep the price they were confirmed at.
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 border border-f1/35 bg-[#FFF5F5] px-4 py-3.5 text-sm text-ink"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-f1" />
          <span className="font-medium leading-snug">{formError}</span>
        </div>
      )}

      {/* Save bar */}
      <div className="sticky bottom-3 z-20 mt-5 border border-ink bg-ink text-white shadow-[0_18px_45px_rgba(10,10,10,0.28)]">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center ${
                dirty ? "bg-f1 text-white" : "bg-white/10 text-white/50"
              }`}
            >
              {dirty ? <Sliders size={19} /> : <Check size={19} />}
            </span>
            <div>
              <p className="font-display text-[1.3rem] font-bold uppercase leading-none tracking-[0.04em]">
                {saving ? "Saving price board…" : dirty ? "Unsaved changes" : "Price board is up to date"}
              </p>
              <p className="mt-1 text-[12px] text-white/50">
                {dirty
                  ? "Save to publish these rates to the website."
                  : "Every rate here matches what customers currently see."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              disabled={!dirty || saving}
              className="btn btn-outline-light btn-sm flex-1 sm:flex-none"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={!dirty || saving}
              className="btn btn-primary btn-sm flex-1 sm:flex-none"
            >
              {saving ? (
                <>
                  <Spinner size={15} />
                  Saving…
                </>
              ) : (
                <>
                  <IndianRupee size={15} />
                  Save Pricing
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
