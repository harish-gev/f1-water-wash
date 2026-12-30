import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { Logo } from "@/components/site/Logo";
import { getAdminSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Operator Sign In",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const user = await getAdminSession();
  if (user) redirect("/admin");

  return (
    <div className="flex min-h-screen flex-col bg-carbon-grid text-white">
      <div className="curb-stripe h-1.5" aria-hidden="true" />
      <header className="wrap flex h-[68px] items-center justify-between">
        <Logo href={null} />
        <a
          href="/"
          className="text-[13px] font-semibold text-white/55 transition-colors hover:text-white"
        >
          ← Back to site
        </a>
      </header>
      <main className="wrap flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-md">
          <AdminLoginForm />
          <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-white/35">
            F1 Car Wash · Velachery operator console
          </p>
        </div>
      </main>
    </div>
  );
}
