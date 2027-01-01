import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/admin/LoginForm";
import { Logo } from "@/components/site/Logo";
import { getAdminSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Operator Sign In",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) redirect("/admin");

  return (
    <main className="relative min-h-screen overflow-hidden bg-carbon-grid text-white">
      <div
        className="pointer-events-none absolute -right-24 top-16 hidden h-[460px] w-[460px] rounded-full bg-f1/10 blur-[120px] lg:block"
        aria-hidden="true"
      />
      <div className="curb-stripe h-2" aria-hidden="true" />

      <div className="wrap relative grid min-h-[calc(100vh-8px)] items-center gap-12 py-10 lg:grid-cols-12 lg:gap-10 lg:py-14">
        {/* Brand side */}
        <div className="hidden lg:col-span-7 lg:block">
          <Logo />
          <p className="eyebrow mt-16 text-white/55">Operator access only</p>
          <h1 className="display-hero mt-5 text-[clamp(4rem,7vw,6.2rem)]">
            The pit wall,
            <br />
            <span className="text-f1">your way.</span>
          </h1>
          <p className="mt-6 max-w-lg text-[16px] leading-relaxed text-white/60">
            Manage today&apos;s wash schedule, update booking statuses, block off time and
            keep your prices current — all from one quiet dashboard.
          </p>

          <div className="mt-10 grid max-w-lg grid-cols-3 gap-px border border-white/10 bg-white/10">
            {[
              { value: "1", label: "Operator" },
              { value: "14", label: "Day booking window" },
              { value: "8h", label: "Secure session" },
            ].map((item) => (
              <div key={item.label} className="bg-ink/80 px-4 py-4">
                <p className="font-display text-[2.3rem] font-black leading-none text-white">
                  {item.value}
                </p>
                <p className="mt-1.5 text-[11px] font-medium uppercase leading-tight tracking-[0.1em] text-white/45">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Form side */}
        <div className="mx-auto w-full max-w-md lg:col-span-5">
          <div className="mb-7 lg:hidden">
            <Logo />
          </div>
          <div className="relative overflow-hidden border border-white/12 bg-ink/90 p-6 shadow-[0_28px_70px_rgba(0,0,0,0.45)] backdrop-blur sm:p-8">
            <div className="absolute inset-x-0 top-0 h-1 bg-f1" aria-hidden="true" />
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-f1-bright">
              Admin console
            </p>
            <h2 className="mt-3 font-display text-[2.6rem] font-extrabold uppercase leading-[0.92] tracking-[0.01em] sm:text-[3rem]">
              Operator
              <br />
              sign in.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/50">
              This area is for the F1 Car Wash operator. Public visitors don&apos;t need
              to sign in to book or track a wash.
            </p>
            <LoginForm />
          </div>
        </div>
      </div>
    </main>
  );
}
