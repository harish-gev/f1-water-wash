import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AlertCircle, ArrowRight, LogOut } from "@/components/ui/Icons";
import { getAdminSession } from "@/lib/auth/session";
import { isISODate, todayIST } from "@/lib/dates";
import { getStore } from "@/lib/store";
import type { AdminDashboardData } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Operator Dashboard",
  robots: { index: false, follow: false },
};

interface AdminPageProps {
  searchParams: Promise<{ date?: string | string[] }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const user = await getAdminSession();
  if (!user) redirect("/admin-login");

  const params = await searchParams;
  const rawDate = Array.isArray(params.date) ? params.date[0] : params.date;
  const today = todayIST();
  const date = rawDate && isISODate(rawDate) ? rawDate : today;

  let data: AdminDashboardData | null = null;
  try {
    data = await getStore().getAdminDashboard(date);
  } catch (error) {
    console.error("[admin] unable to load dashboard:", error);
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-smoke px-5 py-16">
        <div className="w-full max-w-md border border-line bg-white p-8 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center bg-f1 text-white">
            <AlertCircle size={24} />
          </div>
          <p className="mt-5 font-display text-3xl font-extrabold uppercase leading-none">
            Dashboard is refuelling.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            We could not load the bookings right now. Check the database connection and
            try again.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href={`/admin?date=${date}`} className="btn btn-primary">
              Try again
              <ArrowRight size={17} />
            </Link>
            <Link href="/admin-login" className="btn btn-outline-dark">
              <LogOut size={16} />
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AdminDashboard user={user} data={data} />;
}
