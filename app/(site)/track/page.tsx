import type { Metadata } from "next";

import { TrackForm } from "@/components/track/TrackForm";
import { Clock, Shield, Smartphone } from "@/components/ui/Icons";
import { BUSINESS_TIME_LABEL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Track Booking",
  description:
    "Check the live status of your F1 Car Wash booking with your booking ID or mobile number.",
};

interface TrackPageProps {
  searchParams: Promise<{ ref?: string | string[] }>;
}

export default async function TrackPage({ searchParams }: TrackPageProps) {
  const params = await searchParams;
  const ref = typeof params.ref === "string" ? params.ref.slice(0, 40) : "";

  return (
    <>
      <section className="relative overflow-hidden bg-carbon-grid text-white">
        <div
          className="pointer-events-none absolute -right-16 top-0 hidden h-72 w-72 rotate-12 bg-checker opacity-40 lg:block"
          aria-hidden="true"
        />
        <div className="wrap relative py-11 sm:py-14 lg:py-16">
          <p className="eyebrow text-white/60">Track booking</p>
          <div className="mt-4 grid items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h1 className="display-hero text-[clamp(2.9rem,8vw,5.4rem)]">
                Keep an eye
                <br />
                on your <span className="text-f1">wash.</span>
              </h1>
            </div>
            <div className="lg:col-span-4 lg:pb-1">
              <p className="max-w-md text-[15px] leading-relaxed text-white/65">
                Confirmed, on the way, completed or cancelled — see exactly where your
                booking stands. No account needed.
              </p>
            </div>
          </div>

          <ul className="mt-9 flex flex-wrap gap-x-7 gap-y-2 border-t border-white/10 pt-5 text-[13px] font-medium text-white/60">
            <li className="inline-flex items-center gap-2">
              <Smartphone size={15} className="text-f1" />
              Use your booking ID or mobile
            </li>
            <li className="inline-flex items-center gap-2">
              <Clock size={15} className="text-f1" />
              Live status from the operator
            </li>
            <li className="inline-flex items-center gap-2">
              <Shield size={15} className="text-f1" />
              Private — no address shown
            </li>
          </ul>
        </div>
      </section>

      <TrackForm initialQuery={ref} />

      <section className="border-t border-line bg-white py-10">
        <div className="wrap">
          <p className="text-center text-[13px] text-muted">
            Wash slots run daily, {BUSINESS_TIME_LABEL}. Status updates appear here as
            soon as the operator changes them.
          </p>
        </div>
      </section>
    </>
  );
}
