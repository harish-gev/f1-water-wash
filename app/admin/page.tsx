import { redirect } from "next/navigation";

import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { getAdminSession } from "@/lib/auth/session";
import { addDaysISO, isISODate, todayIST } from "@/lib/dates";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

interface AdminPageProps {
  searchParams: Promise<{ date?: string | string[] }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const user = await getAdminSession();
  if (!user) redirect("/admin-login");

  const params = await searchParams;
  const today = todayIST();
  const rawDate = typeof params.date === "string" ? params.date : "";
  const date =
    isISODate(rawDate) &&
    rawDate >= addDaysISO(today, -366) &&
    rawDate <= addDaysISO(today, 366)
      ? rawDate
      : today;

  const data = await getStore().getAdminDashboard(date);
  return <AdminDashboard data={data} user={user} />;
}
