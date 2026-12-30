"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Close, Menu, ArrowRight, Phone } from "@/components/ui/Icons";
import { Logo } from "@/components/site/Logo";
import { BUSINESS } from "@/lib/config";

const links = [
  { href: "/", label: "Home", index: "01" },
  { href: "/services", label: "Services & Pricing", index: "02" },
  { href: "/track", label: "Track Booking", index: "03" },
];

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      <header className="sticky top-0 z-50 border-t-[3px] border-t-f1 border-b border-b-white/10 bg-ink/95 text-white backdrop-blur-md">
        <div className="wrap flex h-[68px] items-center justify-between gap-4">
          <Logo />

          <nav aria-label="Primary" className="hidden items-center gap-8 lg:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`relative py-2 text-[13px] font-semibold tracking-[0.04em] transition-colors ${
                  isActive(link.href) ? "text-white" : "text-white/62 hover:text-white"
                }`}
              >
                {link.label}
                <span
                  className={`absolute inset-x-0 -bottom-[1px] h-[2px] bg-f1 transition-transform duration-200 ${
                    isActive(link.href) ? "scale-x-100" : "scale-x-0"
                  }`}
                />
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex">
              <Link
                href="/book"
                className="btn btn-primary btn-sm"
                aria-current={pathname.startsWith("/book") ? "page" : undefined}
              >
                Book a Slot
                <ArrowRight size={16} />
              </Link>
            </span>
            <span className="sm:hidden">
              <Link
                href="/book"
                className="btn btn-primary btn-sm px-3"
                aria-label="Book a slot"
              >
                Book
              </Link>
            </span>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              className="grid h-10 w-10 place-items-center border border-white/18 text-white transition-colors hover:border-white/50 lg:hidden"
            >
              {open ? <Close size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div
          id="mobile-nav"
          className="fixed inset-x-0 bottom-0 top-[68px] z-40 flex flex-col overflow-y-auto bg-ink text-white lg:hidden"
        >
          <nav aria-label="Mobile" className="wrap flex-1 py-6">
            <ul className="divide-y divide-white/10 border-y border-white/10">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="flex items-center justify-between py-5"
                    onClick={() => setOpen(false)}
                  >
                    <span className="flex items-baseline gap-4">
                      <span className="font-mono text-[11px] text-f1">{link.index}</span>
                      <span
                        className={`font-display text-[30px] font-bold uppercase leading-none tracking-[0.02em] ${
                          isActive(link.href) ? "text-white" : "text-white/75"
                        }`}
                      >
                        {link.label}
                      </span>
                    </span>
                    <ArrowRight size={20} className="text-white/35" />
                  </Link>
                </li>
              ))}
            </ul>

            <Link
              href="/book"
              className="btn btn-primary btn-lg btn-block mt-7"
              onClick={() => setOpen(false)}
            >
              Book a Slot
              <ArrowRight size={18} />
            </Link>

            <div className="mt-8 flex flex-col gap-2 text-sm text-white/55">
              <a
                href={`tel:${BUSINESS.businessPhone}`}
                className="inline-flex items-center gap-2 hover:text-white"
              >
                <Phone size={15} className="text-f1" />
                {BUSINESS.businessPhoneDisplay}
              </a>
              <p className="text-white/40">Doorstep & express foam wash · Velachery</p>
            </div>
          </nav>
          <div className="curb-stripe-dark h-3 shrink-0" aria-hidden="true" />
        </div>
      )}
    </>
  );
}
