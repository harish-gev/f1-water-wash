import type { Metadata } from "next";

import { TrackLookup } from "@/components/track/TrackLookup";

export const metadata: Metadata = {
  title: "Track Booking",
  description:
    "Check the status of your F1 Car Wash booking with your booking ID or mobile number. See whether your wash is confirmed, on the way or completed.",
};

interface TrackPageProps {
  searchParams: Promise<{ ref?: string | string[] }>;
}

export default async function TrackPage({ searchParams }: TrackPageProps) {
  const params = await searchParams;
  const raw = Array.isArray(params.ref) ? params.ref[0] : params.ref;
  const initialQuery = raw ? raw.trim().slice(0, 40) : "";

  return (
    <>
      <section className="relative overflow-hidden bg-carbon-grid text-white">
        <div
          className="pointer-events-none absolute -right-16 top-0 hidden h-64 w-64 rotate-12 bg-checker opacity-40 lg:block"
          aria-hidden="true"
        />
        <div className="wrap relative py-10 sm:py-12">
          <p className="eyebrow text-white/60">Booking lookup</p>
          <h1 className="display-hero mt-3 text-[clamp(2.7rem,7.5vw,4.6rem)]">
            Where&apos;s my <span className="text-f1">wash?</span>
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/62">
            Enter your booking ID or the mobile number you booked with to see live status:
            Confirmed, On the Way or Completed.
          </p>
        </div>
      </section>
      <TrackLookup initialQuery={initialQuery} />
    </>
  );
}
