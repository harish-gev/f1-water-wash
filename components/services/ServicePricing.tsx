"use client";

import { useState } from "react";
import Link from "next/link";

import {
  ArrowRight,
  BikeIcon,
  CarIcon,
  Check,
  Clock,
  Droplet,
  Plug,
  Sparkles,
  Speedometer,
  Wallet,
} from "@/components/ui/Icons";
import { formatDuration, formatRupees } from "@/lib/config";
import { appliesToLabel, packagesWithPrice } from "@/lib/pricing";
import type { AddonDef, Catalog, VehicleGroup, VehicleType } from "@/lib/types";
import { VEHICLES, VEHICLE_GROUPS } from "@/lib/vehicles";

interface ServicePricingProps {
  catalog: Catalog;
}

function AddonIcon({ slug }: { slug: string }) {
  if (slug === "waterless-wash") return <Droplet size={22} />;
  if (slug === "chain-lube") return <Speedometer size={22} />;
  return <Sparkles size={22} />;
}

const goodToKnow = [
  {
    icon: Droplet,
    title: "Water at your place",
    copy: "A tap helps us do a regular wash. No tap? Add the Waterless Wash and we'll bring the rinse-free kit.",
  },
  {
    icon: Plug,
    title: "Power is optional",
    copy: "Our kit runs on battery, so a socket isn't essential. The toggle just tells the operator what to expect.",
  },
  {
    icon: Clock,
    title: "30-min travel buffer",
    copy: "Every wash blocks a 30-minute buffer after it. That's how slots stay realistic and nobody gets rushed.",
  },
  {
    icon: Wallet,
    title: "Pay after the wash",
    copy: "No prepayment and no online gateway. Settle via UPI or cash once you've inspected the finish.",
  },
];

export function ServicePricing({ catalog }: ServicePricingProps) {
  const [group, setGroup] = useState<VehicleGroup>("car");
  const [vehicleType, setVehicleType] = useState<VehicleType>("hatchback");

  const activeGroup = VEHICLE_GROUPS.find((g) => g.group === group) ?? VEHICLE_GROUPS[0];
  const packages = packagesWithPrice(catalog, vehicleType);
  const addons: AddonDef[] = catalog.addons
    .filter((a) => a.active)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  function switchGroup(next: VehicleGroup) {
    setGroup(next);
    const nextGroup = VEHICLE_GROUPS.find((g) => g.group === next);
    if (nextGroup) setVehicleType(nextGroup.types[0]);
  }

  return (
    <>
      <section className="bg-white py-10 sm:py-14">
        <div className="wrap">
          {/* Category tabs */}
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="field-label !mb-2">I&apos;m washing a</p>
              <div
                role="tablist"
                aria-label="Vehicle category"
                className="inline-flex w-full border border-line bg-smoke p-1 sm:w-auto"
              >
                {VEHICLE_GROUPS.map((item) => {
                  const active = item.group === group;
                  const Icon = item.group === "car" ? CarIcon : BikeIcon;
                  return (
                    <button
                      key={item.group}
                      type="button"
                      role="tab"
                      id={`tab-${item.group}`}
                      aria-selected={active}
                      aria-controls="pricing-panel"
                      onClick={() => switchGroup(item.group)}
                      className={`inline-flex flex-1 items-center justify-center gap-2.5 px-5 py-3 font-display text-[20px] font-bold uppercase leading-none tracking-[0.05em] transition-all sm:flex-none sm:px-7 ${
                        active
                          ? "bg-ink text-white shadow-sm"
                          : "text-muted hover:bg-white hover:text-ink"
                      }`}
                    >
                      <Icon size={22} className={active ? "text-f1" : ""} />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:text-right">
              <p className="field-label !mb-2">Vehicle type</p>
              <div
                role="group"
                aria-label="Vehicle type"
                className="flex flex-wrap gap-2"
              >
                {activeGroup.types.map((type) => {
                  const active = type === vehicleType;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setVehicleType(type)}
                      className={`min-h-[46px] border px-4 py-2 text-left transition-all ${
                        active
                          ? "border-f1 bg-f1 text-white shadow-[0_8px_20px_rgba(225,6,0,0.2)]"
                          : "border-line bg-white text-ink hover:border-ink"
                      }`}
                    >
                      <span className="block font-display text-[18px] font-bold uppercase leading-none tracking-[0.04em]">
                        {VEHICLES[type].label}
                      </span>
                      <span
                        className={`mt-1 block text-[10px] font-medium leading-none ${
                          active ? "text-white/75" : "text-muted"
                        }`}
                      >
                        {VEHICLES[type].hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Packages */}
          <div
            id="pricing-panel"
            role="tabpanel"
            aria-labelledby={`tab-${group}`}
            className="mt-9"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.02em] sm:text-[2.3rem]">
                {VEHICLES[vehicleType].label} wash packages
              </h2>
              <p className="text-sm text-muted">
                Prices below are for a <strong className="font-semibold text-ink">{VEHICLES[vehicleType].label}</strong>.
              </p>
            </div>

            {packages.length === 0 ? (
              <div className="mt-6 border border-line bg-smoke p-8 text-center">
                <p className="font-display text-2xl font-bold uppercase">
                  No packages configured right now.
                </p>
                <p className="mt-2 text-sm text-muted">
                  Please check back in a few minutes or message us on WhatsApp.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-5 lg:grid-cols-3">
                {packages.map((pkg, index) => {
                  const featured = pkg.badge === "Most booked";
                  const features = pkg.features[group] ?? [];
                  return (
                    <article
                      key={pkg.slug}
                      className={`relative flex flex-col border p-6 sm:p-7 ${
                        featured
                          ? "border-ink bg-ink text-white shadow-[0_24px_55px_rgba(10,10,10,0.2)]"
                          : "border-line bg-white text-ink"
                      }`}
                    >
                      <span
                        className={`absolute inset-x-0 top-0 h-1 ${featured ? "bg-f1" : "bg-line"}`}
                        aria-hidden="true"
                      />

                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`font-mono text-[10px] uppercase tracking-[0.2em] ${
                            featured ? "text-white/40" : "text-muted"
                          }`}
                        >
                          Package {String(index + 1).padStart(2, "0")}
                        </span>
                        {pkg.badge && (
                          <span
                            className={`px-2.5 py-1 font-display text-[12px] font-bold uppercase tracking-[0.12em] ${
                              featured
                                ? "bg-f1 text-white"
                                : "border border-line bg-smoke text-ink"
                            }`}
                          >
                            {pkg.badge}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-5 font-display text-[2.65rem] font-extrabold uppercase leading-[0.9] tracking-[0.01em]">
                        {pkg.name}
                      </h3>
                      <p
                        className={`mt-2 text-sm font-semibold ${
                          featured ? "text-f1-bright" : "text-f1"
                        }`}
                      >
                        {pkg.tagline}
                      </p>
                      <p
                        className={`mt-4 text-[15px] leading-relaxed ${
                          featured ? "text-white/65" : "text-muted"
                        }`}
                      >
                        {pkg.description}
                      </p>

                      <div
                        className={`mt-6 flex items-end justify-between gap-4 border-y py-5 ${
                          featured ? "border-white/12" : "border-line"
                        }`}
                      >
                        <div>
                          <p
                            className={`font-mono text-[9px] uppercase tracking-[0.18em] ${
                              featured ? "text-white/40" : "text-muted"
                            }`}
                          >
                            For {VEHICLES[vehicleType].label}
                          </p>
                          <p className="mt-1 font-display text-[3.5rem] font-black leading-[0.85]">
                            {formatRupees(pkg.price)}
                          </p>
                        </div>
                        <div
                          className={`flex items-center gap-2 pb-1 text-sm font-semibold ${
                            featured ? "text-white/70" : "text-ink/75"
                          }`}
                        >
                          <Clock size={16} className={featured ? "text-f1-bright" : "text-f1"} />
                          {formatDuration(pkg.durationMinutes)}
                        </div>
                      </div>

                      <ul className="mt-6 flex-1 space-y-3">
                        {features.map((feature) => (
                          <li
                            key={feature}
                            className={`flex items-start gap-2.5 text-[14.5px] leading-snug ${
                              featured ? "text-white/78" : "text-ink/80"
                            }`}
                          >
                            <span
                              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center ${
                                featured ? "bg-f1 text-white" : "bg-f1 text-white"
                              }`}
                            >
                              <Check size={13} strokeWidth={2.6} />
                            </span>
                            {feature}
                          </li>
                        ))}
                      </ul>

                      <Link
                        href={`/book?vehicle=${vehicleType}&package=${pkg.slug}`}
                        className="btn btn-primary mt-7 w-full"
                      >
                        Book {pkg.name}
                        <ArrowRight size={17} />
                      </Link>
                      <p
                        className={`mt-3 text-center text-[12px] ${
                          featured ? "text-white/45" : "text-muted"
                        }`}
                      >
                        Estimated duration · pay after the wash
                      </p>
                    </article>
                  );
                })}
              </div>
            )}

            <p className="mt-5 flex items-start gap-2.5 text-sm text-muted">
              <Clock size={16} className="mt-0.5 shrink-0 text-f1" />
              Estimated duration is wash time at your location. We also reserve a
              30-minute travel buffer after every booking, so appointments never overlap.
            </p>
          </div>
        </div>
      </section>

      {/* Add-ons */}
      <section className="border-y border-line bg-smoke py-14 sm:py-16">
        <div className="wrap">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow text-f1">Optional add-ons</p>
              <h2 className="display-xl mt-3 text-[clamp(2.3rem,5vw,3.5rem)]">
                Go a little <span className="text-f1">extra.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              Add any of these in step 1 of booking. We show exactly how much time and
              money each extra adds before you confirm.
            </p>
          </div>

          {addons.length === 0 ? (
            <p className="mt-8 border border-line bg-white p-6 text-sm text-muted">
              No add-ons are available right now.
            </p>
          ) : (
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {addons.map((addon) => (
                <article
                  key={addon.slug}
                  className="flex items-start gap-4 border border-line bg-white p-5 transition-colors hover:border-ink sm:p-6"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center bg-ink text-white">
                    <AddonIcon slug={addon.slug} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div>
                        <h3 className="font-display text-[1.65rem] font-extrabold uppercase leading-none tracking-[0.015em]">
                          {addon.name}
                        </h3>
                        <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                          {appliesToLabel(addon.appliesTo)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-[1.9rem] font-black leading-none text-f1">
                          +{formatRupees(addon.price)}
                        </p>
                        <p className="mt-1 flex items-center justify-end gap-1 text-[12px] font-medium text-muted">
                          <Clock size={12} />
                          +{formatDuration(addon.durationMinutes)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-muted">{addon.description}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Good to know */}
      <section className="bg-white py-14 sm:py-16">
        <div className="wrap">
          <p className="eyebrow text-f1">Good to know</p>
          <h2 className="display-xl mt-3 text-[clamp(2.3rem,5vw,3.5rem)]">
            Before we <span className="text-f1">pull up.</span>
          </h2>
          <div className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {goodToKnow.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="bg-white p-6">
                  <span className="grid h-11 w-11 place-items-center bg-f1 text-white">
                    <Icon size={21} />
                  </span>
                  <h3 className="mt-4 font-display text-[1.55rem] font-extrabold uppercase leading-none tracking-[0.02em]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted">{item.copy}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
