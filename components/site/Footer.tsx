import Link from "next/link";

import { Logo } from "@/components/site/Logo";
import { Phone, WhatsApp, MapPin, Clock, ArrowRight } from "@/components/ui/Icons";
import { BUSINESS } from "@/lib/config";
import { BUSINESS_TIME_LABEL, SERVICE_AREA_LABEL } from "@/lib/constants";

const explore = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services & Pricing" },
  { href: "/book", label: "Book a Slot" },
  { href: "/track", label: "Track Booking" },
];

export function Footer() {
  const waText = encodeURIComponent(
    "Hi F1 Car Wash, I'd like to know more about a doorstep wash in Velachery.",
  );
  return (
    <footer className="bg-ink text-white">
      <div className="curb-stripe h-1.5" aria-hidden="true" />
      <div className="wrap grid gap-10 py-12 md:grid-cols-12 md:py-16">
        <div className="md:col-span-5">
          <Logo />
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/58">
            Doorstep and express foam wash for cars and two-wheelers in Velachery.
            One operator, careful hands, zero showroom queues.
          </p>
          <Link href="/book" className="btn btn-primary btn-sm mt-6">
            Book a Slot
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="md:col-span-3">
          <h2 className="font-display text-lg font-bold uppercase tracking-[0.14em] text-white">
            Explore
          </h2>
          <ul className="mt-4 space-y-2.5">
            {explore.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-[15px] text-white/60 transition-colors hover:text-white"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-4">
          <h2 className="font-display text-lg font-bold uppercase tracking-[0.14em] text-white">
            Reach the pit lane
          </h2>
          <ul className="mt-4 space-y-3.5 text-[15px] text-white/65">
            <li>
              <a
                href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 transition-colors hover:text-white"
              >
                <WhatsApp size={17} className="shrink-0 text-f1" />
                WhatsApp us
              </a>
            </li>
            <li>
              <a
                href={`tel:${BUSINESS.businessPhone}`}
                className="inline-flex items-center gap-3 transition-colors hover:text-white"
              >
                <Phone size={17} className="shrink-0 text-f1" />
                {BUSINESS.businessPhoneDisplay}
              </a>
            </li>
            <li className="flex items-start gap-3">
              <Clock size={17} className="mt-0.5 shrink-0 text-f1" />
              <span>Open daily · {BUSINESS_TIME_LABEL}</span>
            </li>
            <li className="flex items-start gap-3">
              <MapPin size={17} className="mt-0.5 shrink-0 text-f1" />
              <span>{SERVICE_AREA_LABEL} · Doorstep only</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="wrap flex flex-col gap-2 py-5 text-xs text-white/38 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} F1 Car Wash. Operated in Velachery, Chennai.</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em]">
            Doorstep · Express · Foam
          </p>
        </div>
      </div>
    </footer>
  );
}
