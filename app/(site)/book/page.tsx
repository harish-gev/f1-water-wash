import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { BookingFlow } from "@/components/booking/BookingFlow";
import { ArrowRight, Calendar, WhatsApp } from "@/components/ui/Icons";
import { BUSINESS } from "@/lib/config";
import { todayIST } from "@/lib/dates";
import { getStore } from "@/lib/store";
import type { Catalog } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book a Wash",
  description:
    "Book a doorstep foam wash for your car, bike or scooter in Velachery. Pick a service, choose a live slot and pay after the wash.",
};

function BookingFallback() {
  return (
    <>
      <section className="border-b border-white/10 bg-carbon-grid text-white">
        <div className="wrap py-8 sm:py-10 lg:py-11">
          <div className="skeleton-dark h-3.5 w-40" />
          <div className="skeleton-dark mt-5 h-12 w-full max-w-md" />
        </div>
      </section>
      <section className="bg-smoke py-8">
        <div className="wrap grid gap-7 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            <div className="skeleton h-[420px] border border-line bg-white" />
          </div>
          <div className="hidden lg:col-span-4 lg:block">
            <div className="skeleton-dark h-[340px]" />
          </div>
        </div>
      </section>
    </>
  );
}

function BookingUnavailable() {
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
            We couldn&apos;t load the wash menu just now. Please refresh this page, or
            message us on WhatsApp and we&apos;ll slot you in manually.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/services" className="btn btn-primary">
              View services
              <ArrowRight size={17} />
            </Link>
            <a
              href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(
                "Hi F1 Car Wash, I'd like to book a doorstep wash in Velachery.",
              )}`}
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

export default async function BookPage() {
  let catalog: Catalog | null = null;
  try {
    catalog = await getStore().getCatalog();
  } catch (error) {
    console.error("[book] unable to load catalog:", error);
  }

  if (!catalog || catalog.packages.length === 0) {
    return <BookingUnavailable />;
  }

  const todayISO = todayIST();

  return (
    <Suspense fallback={<BookingFallback />}>
      <BookingFlow catalog={catalog} todayISO={todayISO} />
    </Suspense>
  );
}
