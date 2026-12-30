"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { AlertCircle, Check, Clock, IndianRupee, Spinner } from "@/components/ui/Icons";
import { vehicleTypeLabel } from "@/lib/config";
import type { Catalog, VehicleType } from "@/lib/types";
import { VEHICLES } from "@/lib/vehicles";

interface AdminPricingEditorProps {
  catalog: Catalog;
}

interface PackageRow {
  key: string;
  slug: string;
  packageName: string;
  vehicleType: VehicleType;
  price: string;
  duration: string;
}

interface AddonRow {
  slug: string;
  name: string;
  price: string;
  duration: string;
  active: boolean;
}

const VEHICLE_ORDER: VehicleType[] = ["hatchback", "sedan", "suv", "bike", "scooter"];

function buildPackageRows(catalog: Catalog): PackageRow[] {
  const rows: PackageRow[] = [];
  for (const pkg of catalog.packages) {
    for (const vehicleType of VEHICLE_ORDER) {
      const info = pkg.prices[vehicleType];
      if (!info) continue;
      rows.push({
        key: `${pkg.slug}:${vehicleType}`,
        slug: pkg.slug,
        packageName: pkg.name,
        vehicleType,
        price: String(info.price),
        duration: String(info.durationMinutes),
      });
    }
  }
  return rows;
}

function buildAddonRows(catalog: Catalog): AddonRow[] {
  return catalog.addons.map((addon) => ({
    slug: addon.slug,
    name: addon.name,
    price: String(addon.price),
    duration: String(addon.durationMinutes),
    active: addon.active,
  }));
}

function toInt(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return Number.isSafeInteger(n) ? n : null;
}

export function AdminPricingEditor({ catalog }: AdminPricingEditorProps) {
  const router = useRouter();
  const [packageRows, setPackageRows] = useState<PackageRow[]>(() => buildPackageRows(catalog));
  const [addonRows, setAddonRows] = useState<AddonRow[]>(() => buildAddonRows(catalog));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setPackageRows(buildPackageRows(catalog));
    setAddonRows(buildAddonRows(catalog));
  }, [catalog]);

  function updatePackageRow(key: string, field: "price" | "duration", value: string) {
    setNotice(null);
    setPackageRows((rows) =>
      rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  }

  function updateAddonRow(slug: string, patch: Partial<Pick<AddonRow, "price" | "duration" | "active">>) {
    setNotice(null);
    setAddonRows((rows) =>
      rows.map((row) => (row.slug === slug ? { ...row, ...patch } : row)),
    );
  }

  async function save() {
    if (saving) return;
    setError(null);
    setNotice(null);

    const packages = [];
    for (const row of packageRows) {
      const price = toInt(row.price);
      const duration = toInt(row.duration);
      if (price === null || duration === null) {
        setError(`${row.packageName} · ${vehicleTypeLabel(row.vehicleType)}: enter whole numbers for price and duration.`);
        return;
      }
      if (price > 100000) {
        setError(`${row.packageName} · ${vehicleTypeLabel(row.vehicleType)}: price is too high.`);
        return;
      }
      if (duration < 15 || duration > 180) {
        setError(`${row.packageName} · ${vehicleTypeLabel(row.vehicleType)}: duration must be 15–180 minutes.`);
        return;
      }
      packages.push({
        slug: row.slug,
        vehicleType: row.vehicleType,
        price,
        durationMinutes: duration,
      });
    }

    const addons = [];
    for (const row of addonRows) {
      const price = toInt(row.price);
      const duration = toInt(row.duration);
      if (price === null || duration === null) {
        setError(`${row.name}: enter whole numbers for price and duration.`);
        return;
      }
      if (price > 100000 || duration > 120) {
        setError(`${row.name}: check the price and duration values.`);
        return;
      }
      addons.push({ slug: row.slug, price, durationMinutes: duration, active: row.active });
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packages, addons }),
      });
      if (res.status === 401) {
        router.replace("/admin-login");
        return;
      }
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const fieldMessage =
          payload?.error?.fields && typeof payload.error.fields === "object"
            ? (Object.values(payload.error.fields)[0] as string | undefined)
            : undefined;
        setError(fieldMessage ?? payload?.error?.message ?? "Could not save prices. Please try again.");
        return;
      }
      setNotice("Prices saved. The website uses the new prices right away. Existing bookings keep the price they booked at.");
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="border border-line bg-white">
      <div className="h-1 bg-f1" aria-hidden="true" />
      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center bg-ink text-white">
              <IndianRupee size={18} />
            </span>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                Price board
              </p>
              <h2 className="font-display text-[1.7rem] font-extrabold uppercase leading-none tracking-[0.015em]">
                Edit service pricing
              </h2>
            </div>
          </div>
          <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">
            Changes apply to new bookings only. Old bookings keep the price they were
            booked at.
          </p>
        </div>

        {/* Packages */}
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {catalog.packages.map((pkg) => (
            <div key={pkg.slug} className="border border-line">
              <div className="flex items-center justify-between gap-2 border-b border-line bg-smoke px-3 py-2.5">
                <p className="font-display text-[1.3rem] font-extrabold uppercase leading-none tracking-[0.02em]">
                  {pkg.name}
                </p>
                {!pkg.active && (
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    Hidden
                  </span>
                )}
              </div>
              <div className="divide-y divide-line">
                {packageRows
                  .filter((row) => row.slug === pkg.slug)
                  .map((row) => (
                    <div
                      key={row.key}
                      className="grid grid-cols-[1fr_84px_76px] items-center gap-2 px-3 py-2"
                    >
                      <label
                        htmlFor={`price-${row.key}`}
                        className="text-[13px] font-semibold leading-tight"
                      >
                        {VEHICLES[row.vehicleType].label}
                      </label>
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-muted"
                        >
                          ₹
                        </span>
                        <input
                          id={`price-${row.key}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={100000}
                          step={1}
                          value={row.price}
                          onChange={(event) =>
                            updatePackageRow(row.key, "price", event.target.value)
                          }
                          aria-label={`${pkg.name} ${VEHICLES[row.vehicleType].label} price in rupees`}
                          className="field !min-h-[38px] !pl-6 !py-1 text-right font-mono text-[14px] font-semibold"
                        />
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={15}
                          max={180}
                          step={5}
                          value={row.duration}
                          onChange={(event) =>
                            updatePackageRow(row.key, "duration", event.target.value)
                          }
                          aria-label={`${pkg.name} ${VEHICLES[row.vehicleType].label} duration in minutes`}
                          className="field !min-h-[38px] !py-1 !pr-6 text-right font-mono text-[14px]"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted"
                        >
                          min
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>

        {/* Add-ons */}
        <div className="mt-5">
          <p className="field-label flex items-center gap-1.5">
            <Clock size={14} className="text-f1" />
            Add-ons
          </p>
          <div className="border border-line">
            <div className="hidden grid-cols-[1fr_110px_110px_86px] gap-2 border-b border-line bg-smoke px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted sm:grid">
              <span>Add-on</span>
              <span>Price (₹)</span>
              <span>Extra time (min)</span>
              <span>Show on site</span>
            </div>
            <div className="divide-y divide-line">
              {addonRows.map((row) => (
                <div
                  key={row.slug}
                  className="grid grid-cols-2 items-center gap-2 px-3 py-2.5 sm:grid-cols-[1fr_110px_110px_86px]"
                >
                  <p className="col-span-2 font-display text-[1.2rem] font-bold uppercase leading-none tracking-[0.02em] sm:col-span-1">
                    {row.name}
                  </p>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100000}
                    step={1}
                    value={row.price}
                    onChange={(event) =>
                      updateAddonRow(row.slug, { price: event.target.value })
                    }
                    aria-label={`${row.name} price in rupees`}
                    className="field !min-h-[38px] !py-1 font-mono text-[14px] font-semibold"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={120}
                    step={5}
                    value={row.duration}
                    onChange={(event) =>
                      updateAddonRow(row.slug, { duration: event.target.value })
                    }
                    aria-label={`${row.name} extra minutes`}
                    className="field !min-h-[38px] !py-1 font-mono text-[14px]"
                  />
                  <label className="col-span-2 inline-flex items-center gap-2 text-[13px] font-medium sm:col-span-1">
                    <input
                      type="checkbox"
                      checked={row.active}
                      onChange={(event) =>
                        updateAddonRow(row.slug, { active: event.target.checked })
                      }
                      className="h-[18px] w-[18px] accent-[#e10600]"
                    />
                    {row.active ? "Active" : "Hidden"}
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 text-[13px] font-medium text-f1">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="mt-4 flex items-start gap-2 border border-f1/25 bg-[#FFF5F5] px-3 py-2 text-[13px] font-medium text-ink"
          >
            <Check size={15} className="mt-0.5 shrink-0 text-f1" strokeWidth={2.6} />
            {notice}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <button type="button" onClick={() => void save()} disabled={saving} className="btn btn-primary px-7">
            {saving ? (
              <>
                <Spinner size={16} />
                Saving prices…
              </>
            ) : (
              <>Save prices</>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
