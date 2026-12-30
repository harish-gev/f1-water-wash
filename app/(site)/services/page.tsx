import type { Metadata } from "next";
import Link from "next/link";

import { ServicePricing } from "@/components/services/ServicePricing";
import { ArrowRight, Clock, Shield, Wallet } from "@/components/ui/Icons";
import { getStore } from "@/lib/store";
import type { Catalog } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Services & Pricing",
  description:
    "Transparent car and two-wheeler wash prices in Velachery. Compare Express Foam Wash, Deep Clean Wash and Showroom Detail for Hatchback, Sedan, SUV, Bike and Scooter.",
};

export default async function ServicesPage() {
  let catalog: Catalog | null = null;
  try {
    catalog = await getStore().getCatalog();
  } catch (error) {
    console.error("[services] unable to load catalog:", error);
  }

  return (
    <>
      <section className="relative overflow-hidden bg-carbon-grid text-white">
        <div
          className="pointer-events-none absolute -right-16 top-0 hidden h-72 w-72 rotate-12 bg-checker opacity-40 lg:block"
          aria-hidden="true"
        />
        <div className="wrap relative py-11 sm:py-14 lg:py-16">
          <p className="eyebrow text-white/60">Services &amp; pricing</p>
          <div className="mt-4 grid items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h1 className="display-hero text-[clamp(2.9rem,8vw,5.4rem)]">
                One price board.
                <br />
                <span className="text-f1">No surprises.</span>
              </h1>
            </div>
            <div className="lg:col-span-4 lg:pb-1">
              <p className="max-w-md text-[15px] leading-relaxed text-white/65">
                Pick your vehicle type and compare every package. What you see is what
                you pay — after the wash, via UPI or cash.
              </p>
            </div>
          </div>

          <ul className="mt-9 flex flex-wrap gap-x-7 gap-y-2 border-t border-white/10 pt-5 text-[13px] font-medium text-white/60">
            <li className="inline-flex items-center gap-2">
              <Wallet size={15} className="text-f1" />
              Pay after the wash
            </li>
            <li className="inline-flex items-center gap-2">
              <Clock size={15} className="text-f1" />
              Real durations, not guesses
            </li>
            <li className="inline-flex items-center gap-2">
              <Shield size={15} className="text-f1" />
              Doorstep setup included
            </li>
          </ul>
        </div>
      </section>

      {catalog ? (
        <ServicePricing catalog={catalog} />
      ) : (
        <section className="bg-white py-20">
          <div className="wrap">
            <div className="mx-auto max-w-lg border border-line bg-smoke p-8 text-center">
              <p className="font-display text-3xl font-extrabold uppercase">
                Price board is refuelling.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                We couldn&apos;t load live service prices just now. Please refresh in a
                moment, or head to the booking page to try again.
              </p>
              <Link href="/book" className="btn btn-primary mt-6">
                Try booking
                <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="relative overflow-hidden bg-f1 text-white">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rotate-12 bg-checker opacity-25"
          aria-hidden="true"
        />
        <div className="wrap relative flex flex-col gap-6 py-12 sm:py-14 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/75">
              Ready when you are
            </p>
            <h2 className="display-xl mt-2 max-w-[16ch] text-[clamp(2.4rem,5.5vw,3.9rem)]">
              Pick a package. Grab a slot.
            </h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/book" className="btn btn-dark btn-lg">
              Book a Slot
              <ArrowRight size={18} />
            </Link>
            <Link href="/track" className="btn btn-light btn-lg">
              Track Booking
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
