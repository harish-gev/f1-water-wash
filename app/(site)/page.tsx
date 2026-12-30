import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { NextAvailable } from "@/components/site/NextAvailable";
import {
  ArrowRight,
  ArrowUpRight,
  Ban,
  Calendar,
  CarIcon,
  Check,
  Clock,
  Droplet,
  IndianRupee,
  MapPin,
  Sparkles,
  Speedometer,
  User,
  Wallet,
} from "@/components/ui/Icons";
import { formatRupees } from "@/lib/config";
import { BUSINESS_TIME_LABEL } from "@/lib/constants";
import { getStore } from "@/lib/store";
import type { Catalog, NextAvailableSlot, PackageDef, VehicleGroup } from "@/lib/types";
import { groupForVehicle } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Doorstep & Express Foam Wash in Velachery",
  description:
    "F1 Car Wash brings a careful foam wash for cars, bikes and scooters right to your doorstep in Velachery, Chennai. Live slots, clear prices, pay after the wash.",
};

const tickerItems = [
  "Doorstep wash in Velachery",
  "Cars · Bikes · Scooters",
  "Snow foam. Hand dry.",
  "UPI or cash after wash",
  `Open daily · ${BUSINESS_TIME_LABEL}`,
];

const howItWorks = [
  {
    number: "01",
    title: "Pick Service",
    copy: "Tell us what you ride, choose a wash package and tick any add-ons. Your total and duration update instantly.",
    icon: CarIcon,
  },
  {
    number: "02",
    title: "Choose Slot & Location",
    copy: "See genuinely open slots, pick one and share your Velachery address. Already-booked slots and travel buffers are blocked automatically.",
    icon: Calendar,
  },
  {
    number: "03",
    title: "Sparkling Clean",
    copy: "The operator turns up with foam, gear and towels. You point to the vehicle — then pay via UPI or cash after the wash.",
    icon: Sparkles,
  },
];

const soloPoints = [
  "Doorstep or bay wash in Velachery",
  "One operator from booking to final wipe",
  "Battery-powered gear for flexible parking",
  "Waterless add-on for spots without a tap",
  "Pay via UPI or cash after the wash",
  "30-min travel buffer around every booking",
];

const neighbourhoods = [
  "Velachery",
  "Vijayanagar",
  "Baby Nagar",
  "Tansi Nagar",
  "Dhandeeswaram",
];

function minPriceForGroup(pkg: PackageDef, group: VehicleGroup): number | null {
  let min: number | null = null;
  for (const [type, info] of Object.entries(pkg.prices)) {
    if (!info) continue;
    if (groupForVehicle(type as keyof typeof pkg.prices) !== group) continue;
    if (min === null || info.price < min) min = info.price;
  }
  return min;
}

export default async function HomePage() {
  let catalog: Catalog | null = null;
  let nextSlot: NextAvailableSlot | null = null;
  let unavailable = false;
  try {
    const store = getStore();
    const [catalogData, slot] = await Promise.all([
      store.getCatalog(),
      store.findNextAvailable(45),
    ]);
    catalog = catalogData;
    nextSlot = slot;
  } catch (error) {
    console.error("[home] unable to load live store data:", error);
    unavailable = true;
  }

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-carbon-grid text-white">
        <div
          className="pointer-events-none absolute -left-24 top-24 hidden h-[420px] w-[420px] rounded-full bg-f1/10 blur-[110px] lg:block"
          aria-hidden="true"
        />
        <div className="wrap relative grid items-center gap-10 pb-10 pt-11 sm:pt-14 lg:min-h-[700px] lg:grid-cols-12 lg:gap-8 lg:pb-16 lg:pt-16">
          <div className="relative z-10 lg:col-span-7 xl:col-span-7">
            <p className="eyebrow animate-rise text-white/65">
              Velachery&apos;s doorstep car &amp; bike wash
            </p>

            <h1 className="display-hero mt-5 animate-rise text-[clamp(3.3rem,15vw,5.8rem)] [animation-delay:60ms] xl:text-[6.5rem]">
              Doorstep &amp;
              <br />
              Express Foam
              <br />
              Wash in
              <br />
              <span className="text-f1">Velachery.</span>
            </h1>

            <p className="mt-6 max-w-[32rem] animate-rise text-[16px] leading-relaxed text-white/68 [animation-delay:130ms] sm:text-[17px]">
              A solo-operator, detail-obsessed foam wash for cars, bikes and scooters.
              We bring the foam, the gear and the eye for detail — you just point to
              your ride.
            </p>

            <div className="mt-7 flex animate-rise flex-col gap-3 [animation-delay:190ms] sm:flex-row sm:items-center">
              <Link href="/book" className="btn btn-primary btn-lg">
                Book a Slot
                <ArrowRight size={18} />
              </Link>
              <Link href="/services" className="btn btn-outline-light btn-lg">
                See Prices
              </Link>
            </div>

            <ul className="mt-6 flex animate-rise flex-wrap gap-x-8 gap-y-2 text-[13px] font-medium text-white/60 [animation-delay:240ms]">
              <li className="inline-flex items-center gap-2">
                <Check size={15} className="text-f1" />
                Cars, bikes &amp; scooters
              </li>
              <li className="inline-flex items-center gap-2">
                <Check size={15} className="text-f1" />
                No prepayment
              </li>
              <li className="inline-flex items-center gap-2">
                <Check size={15} className="text-f1" />
                Doorstep in Velachery
              </li>
            </ul>

            <div className="mt-8 max-w-[34rem] animate-rise [animation-delay:300ms]">
              <NextAvailable initialSlot={nextSlot} initialUnavailable={unavailable} />
            </div>
          </div>

          <div className="relative lg:col-span-5 xl:col-span-5">
            <div className="relative mx-auto max-w-[620px]">
              <div
                className="absolute -right-3 -top-3 hidden h-full w-full border border-f1/70 sm:block"
                aria-hidden="true"
              />
              <div className="relative aspect-[4/3] overflow-hidden bg-carbon [clip-path:polygon(0_0,100%_0,100%_88%,88%_100%,0_100%)] sm:aspect-[16/10] lg:aspect-[4/5]">
                <Image
                  src="/images/foam-wash.jpg"
                  alt="Close-up of snow foam clinging to a glossy black car during an express foam wash"
                  fill
                  priority
                  sizes="(min-width: 1024px) 42vw, 94vw"
                  className="object-cover object-[58%_46%]"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute left-4 top-4 inline-flex items-center gap-2 border border-white/20 bg-ink/70 px-2.5 py-1.5 backdrop-blur-sm sm:left-5 sm:top-5">
                  <span className="h-1.5 w-1.5 bg-f1" aria-hidden="true" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/75">
                    Express foam · Velachery
                  </span>
                </div>
                <div className="absolute inset-x-5 bottom-5 sm:inset-x-7 sm:bottom-7">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-f1">
                    The F1 finish
                  </p>
                  <p className="mt-1.5 font-display text-[2rem] font-extrabold uppercase leading-[0.95] tracking-[0.01em] text-white sm:text-[2.4rem]">
                    Snow foam.
                    <br />
                    Hand dry. Zero water spots.
                  </p>
                </div>
              </div>

              <div className="absolute -bottom-5 -left-2 hidden items-center gap-3 border border-white/15 bg-ink/95 px-4 py-3 shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur sm:flex">
                <span className="font-display text-[2.8rem] font-black leading-none text-f1">
                  1
                </span>
                <span className="text-[11px] font-semibold uppercase leading-[1.45] tracking-[0.14em] text-white/55">
                  Operator.
                  <br />
                  <span className="text-white">Zero handoffs.</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Marquee ──────────────────────────────────────────── */}
      <div className="overflow-hidden border-y border-black/20 bg-f1 py-3 text-white">
        <div className="flex w-max animate-marquee items-center">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
              {tickerItems.map((item) => (
                <span
                  key={`${copy}-${item}`}
                  className="flex items-center gap-6 px-6 font-display text-[17px] font-bold uppercase leading-none tracking-[0.12em] sm:text-[19px]"
                >
                  {item}
                  <span className="inline-block h-2 w-2 rotate-45 bg-ink" aria-hidden="true" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ── How it works ─────────────────────────────────────── */}
      <section className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="wrap">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow text-f1">How it works</p>
              <h2 className="display-xl mt-4 max-w-[16ch] text-[clamp(2.8rem,7vw,4.8rem)]">
                Three steps. <span className="text-f1">Zero queue.</span>
              </h2>
            </div>
            <p className="max-w-sm text-[15px] leading-relaxed text-muted lg:pb-1">
              No app download, no account and no waiting room. Your wash goes from
              screen to driveway in about a minute.
            </p>
          </div>

          <ol className="mt-11 grid gap-5 md:grid-cols-3 lg:gap-6">
            {howItWorks.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.number}
                  className="group relative flex flex-col border border-line bg-white p-6 transition-all duration-200 hover:border-ink hover:shadow-[8px_8px_0_#0A0A0A] sm:p-7"
                >
                  <span
                    className="absolute right-0 top-0 h-1 w-16 bg-f1 transition-all duration-200 group-hover:w-full"
                    aria-hidden="true"
                  />
                  <div className="flex items-start justify-between gap-4">
                    <span className="font-display text-[4.4rem] font-black leading-[0.8] text-f1">
                      {step.number}
                    </span>
                    <span className="grid h-12 w-12 shrink-0 place-items-center border border-line bg-smoke text-ink transition-colors duration-200 group-hover:border-f1 group-hover:bg-f1 group-hover:text-white">
                      <Icon size={24} />
                    </span>
                  </div>
                  <h3 className="mt-7 font-display text-[2.15rem] font-extrabold uppercase leading-none tracking-[0.01em]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted">{step.copy}</p>
                </li>
              );
            })}
          </ol>

          <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm text-muted">
              <Clock size={16} className="text-f1" />
              Booking takes less than 60 seconds.
            </p>
            <Link
              href="/book"
              className="group inline-flex items-center gap-2 font-display text-[19px] font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:text-f1"
            >
              Start my booking
              <ArrowRight
                size={19}
                className="text-f1 transition-transform group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Wash menu ────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-ink py-16 text-white sm:py-20 lg:py-24">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35] [mask-image:linear-gradient(to_bottom,black,transparent_55%)]"
          aria-hidden="true"
        >
          <div className="absolute right-0 top-0 h-80 w-80 bg-checker" />
        </div>
        <div className="wrap relative">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow text-white/55">The wash menu</p>
              <h2 className="display-xl mt-4 max-w-[15ch] text-[clamp(2.8rem,7vw,4.8rem)]">
                Pick your level of <span className="text-f1">clean.</span>
              </h2>
            </div>
            <Link
              href="/services"
              className="group inline-flex items-center gap-2 self-start font-display text-[19px] font-bold uppercase tracking-[0.06em] text-white transition-colors hover:text-f1 sm:self-auto sm:pb-2"
            >
              Full price board
              <ArrowUpRight
                size={19}
                className="text-f1 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </Link>
          </div>

          {catalog ? (
            <>
              <div className="mt-11 grid gap-5 lg:grid-cols-3">
                {catalog.packages.map((pkg) => {
                  const featured = pkg.badge === "Most booked";
                  const carFrom = minPriceForGroup(pkg, "car");
                  const bikeFrom = minPriceForGroup(pkg, "two_wheeler");
                  return (
                    <article
                      key={pkg.slug}
                      className={`relative flex flex-col overflow-hidden border p-6 transition-transform duration-200 hover:-translate-y-1 sm:p-7 ${
                        featured
                          ? "border-white bg-white text-ink shadow-[0_24px_60px_rgba(0,0,0,0.35)]"
                          : "border-white/12 bg-carbon text-white hover:border-white/30"
                      }`}
                    >
                      <span
                        className={`absolute inset-x-0 top-0 h-1 ${featured ? "bg-f1" : "bg-white/10"}`}
                        aria-hidden="true"
                      />
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`font-mono text-[10px] uppercase tracking-[0.2em] ${
                            featured ? "text-f1" : "text-white/40"
                          }`}
                        >
                          Wash package
                        </span>
                        {pkg.badge && (
                          <span
                            className={`px-2.5 py-1 font-display text-[12px] font-bold uppercase tracking-[0.12em] ${
                              featured ? "bg-f1 text-white" : "bg-white/10 text-white/80"
                            }`}
                          >
                            {pkg.badge}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-5 font-display text-[2.45rem] font-extrabold uppercase leading-[0.92] tracking-[0.01em]">
                        {pkg.name}
                      </h3>
                      <p
                        className={`mt-2 text-sm font-semibold ${
                          featured ? "text-f1" : "text-white/55"
                        }`}
                      >
                        {pkg.tagline}
                      </p>
                      <p
                        className={`mt-4 text-[15px] leading-relaxed ${
                          featured ? "text-muted" : "text-white/62"
                        }`}
                      >
                        {pkg.description}
                      </p>

                      <div
                        className={`mt-6 grid grid-cols-2 gap-3 border-y py-4 ${
                          featured ? "border-line" : "border-white/10"
                        }`}
                      >
                        <div>
                          <p
                            className={`font-mono text-[9px] uppercase tracking-[0.18em] ${
                              featured ? "text-muted" : "text-white/40"
                            }`}
                          >
                            Cars from
                          </p>
                          <p className="mt-1 font-display text-[2rem] font-extrabold leading-none">
                            {carFrom !== null ? formatRupees(carFrom) : "—"}
                          </p>
                        </div>
                        <div>
                          <p
                            className={`font-mono text-[9px] uppercase tracking-[0.18em] ${
                              featured ? "text-muted" : "text-white/40"
                            }`}
                          >
                            Two-wheelers from
                          </p>
                          <p className="mt-1 font-display text-[2rem] font-extrabold leading-none">
                            {bikeFrom !== null ? formatRupees(bikeFrom) : "—"}
                          </p>
                        </div>
                      </div>

                      <Link
                        href={`/book?package=${pkg.slug}`}
                        className={`btn mt-6 w-full ${
                          featured ? "btn-primary" : "btn-outline-light"
                        }`}
                      >
                        Book {pkg.name}
                        <ArrowRight size={17} />
                      </Link>
                    </article>
                  );
                })}
              </div>
              <p className="mt-6 flex items-start gap-2.5 text-sm text-white/48">
                <Check size={17} className="mt-0.5 shrink-0 text-f1" />
                Every package includes doorstep setup in Velachery, foam, equipment and a
                post-wash towel dry. Exact prices depend on your vehicle type.
              </p>
            </>
          ) : (
            <div className="mt-11 border border-white/15 bg-carbon p-8">
              <p className="font-display text-2xl font-bold uppercase">Menu is refuelling.</p>
              <p className="mt-2 text-sm text-white/60">
                We couldn&apos;t load live prices just now. Please check the services page
                in a moment.
              </p>
              <Link href="/services" className="btn btn-outline-light btn-sm mt-5">
                Open services
                <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ── Solo operator ────────────────────────────────────── */}
      <section className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="wrap grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="relative lg:col-span-6">
            <div
              className="absolute -bottom-3 -left-3 hidden h-full w-[88%] border border-ink sm:block"
              aria-hidden="true"
            />
            <div className="relative aspect-[4/3] overflow-hidden bg-carbon [clip-path:polygon(0_0,100%_0,100%_100%,10%_100%,0_88%)]">
              <Image
                src="/images/interior-detail.jpg"
                alt="Freshly detailed car cockpit with clean dashboard and stitched steering wheel"
                fill
                sizes="(min-width: 1024px) 48vw, 94vw"
                className="object-cover object-center"
              />
              <div
                className="absolute inset-0 bg-gradient-to-tr from-ink/55 via-transparent to-transparent"
                aria-hidden="true"
              />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 sm:bottom-7 sm:left-7">
                <p className="max-w-[16rem] font-display text-[1.8rem] font-extrabold uppercase leading-[0.95] text-white sm:text-[2.1rem]">
                  The details you notice. And the ones you don&apos;t.
                </p>
                <span className="hidden shrink-0 bg-f1 px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-white sm:inline-block">
                  Inside · Outside
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 lg:pl-2">
            <p className="eyebrow text-f1">The one-man pit crew</p>
            <h2 className="display-xl mt-4 text-[clamp(2.6rem,6vw,4.2rem)]">
              No rotating staff.
              <br />
              <span className="text-f1">No handoffs.</span>
            </h2>
            <p className="mt-5 max-w-[34rem] text-[16px] leading-relaxed text-muted">
              F1 Car Wash is run by one person who takes your booking, turns up on time
              and washes every panel personally. Fewer cars per day means a lot more
              care per car.
            </p>

            <ul className="mt-7 grid gap-3 sm:grid-cols-2">
              {soloPoints.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-[14.5px] font-medium text-ink/85">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center bg-f1 text-white">
                    <Check size={13} strokeWidth={2.6} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-6">
              <Link href="/book" className="btn btn-primary">
                Book your slot
                <ArrowRight size={17} />
              </Link>
              <p className="flex items-center gap-2 text-sm text-muted">
                <Wallet size={16} className="text-f1" />
                UPI or cash, after the wash.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Service area ─────────────────────────────────────── */}
      <section className="border-y border-white/10 bg-carbon text-white">
        <div className="wrap flex flex-col gap-7 py-10 lg:flex-row lg:items-center lg:justify-between lg:py-12">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center bg-f1 text-white">
              <MapPin size={23} />
            </span>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
                Service area
              </p>
              <h2 className="mt-1 font-display text-[2.2rem] font-extrabold uppercase leading-none tracking-[0.01em] sm:text-[2.6rem]">
                Velachery, Chennai <span className="text-f1">600042</span>
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/55">
                Doorstep slots across Velachery and the streets in between. Not sure if
                your street is covered? Drop us a WhatsApp before booking.
              </p>
            </div>
          </div>
          <ul className="flex max-w-md flex-wrap gap-2">
            {neighbourhoods.map((area) => (
              <li
                key={area}
                className="border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[13px] font-medium text-white/70"
              >
                {area}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Final CTA ────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-f1 text-white">
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rotate-12 bg-checker opacity-30"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full border-[28px] border-black/10"
          aria-hidden="true"
        />
        <div className="wrap relative py-16 sm:py-20 lg:py-24">
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-white/75">
            Your ride called.
          </p>
          <h2 className="display-hero mt-4 max-w-[13ch] text-[clamp(3rem,8.5vw,6.4rem)]">
            It wants a <span className="text-ink">foam bath.</span>
          </h2>
          <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-white/85 sm:text-[17px]">
            Pick a slot, we&apos;ll bring the bubbles. Pay only after the wash — via UPI
            or cash.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/book" className="btn btn-dark btn-lg">
              Book a Slot
              <ArrowRight size={18} />
            </Link>
            <Link href="/services" className="btn btn-light btn-lg">
              Compare Packages
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-7 gap-y-2 text-[13px] font-medium text-white/80">
            <span className="inline-flex items-center gap-2">
              <Ban size={15} />
              No queues
            </span>
            <span className="inline-flex items-center gap-2">
              <Droplet size={15} />
              Foam wash or waterless
            </span>
            <span className="inline-flex items-center gap-2">
              <IndianRupee size={15} />
              Pay after the wash
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
