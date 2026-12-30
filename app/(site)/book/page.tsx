import type { Metadata } from "next";
import Link from "next/link";

import { BookingFlow } from "@/components/booking/BookingFlow";
import { ArrowRight, WhatsApp } from "@/components/ui/Icons";
import { BUSINESS } from "@/lib/config";
import { todayIST } from "@/lib/dates";
import { getStore } from "@/lib/store";
import type { Catalog } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book a Slot",
  description:
    "Book a doorstep or express foam wash for your car, bike or scooter in Velachery. Pick a live slot, share your address and pay via UPI or cash after the wash.",
};

interface BookPageProps {
  searchParams: Promise<{
    vehicle?: string | string[];
    package?: string | string[];
    date?: string | string[];
    time?: string | string[];
  }>;
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function BookPage({ searchParams }: BookPageProps) {
  const params = await searchParams;
  let catalog: Catalog | null = null;
  try {
    catalog = await getStore().getCatalog();
  } catch (error) {
    console.error("[book] unable to load catalog:", error);
  }

  if (!catalog || catalog.packages.length === 0) {
    const waText = encodeURIComponent(
      "Hi F1 Car Wash, I'd like to book a wash in Velachery.",
    );
    return (
      <section className="bg-smoke py-16 sm:py-20">
        <div className="wrap">
          <div className="mx-auto max-w-lg border border-line bg-white p-8 text-center">
            <div className="h-1 w-16 bg-f1 mx-auto" aria-hidden="true" />
            <p className="mt-5 font-display text-3xl font-extrabold uppercase leading-none">
              Booking is refuelling.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              We couldn&apos;t load live prices and slots just now. Please refresh in a
              moment, or message us on WhatsApp and we will book you in.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/book" className="btn btn-primary">
                Try again
                <ArrowRight size={17} />
              </Link>
              <a
                href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${waText}`}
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

  const initial = {
    vehicle: first(params.vehicle),
    packageSlug: first(params.package),
    date: first(params.date),
    time: first(params.time),
  };

  return (
    <BookingFlow catalog={catalog} todayISO={todayIST()} initial={initial} />
  );
}
