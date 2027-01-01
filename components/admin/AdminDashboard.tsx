"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { EarningsTab } from "@/components/admin/EarningsTab";
import { PricingTab } from "@/components/admin/PricingTab";
import { ScheduleTab } from "@/components/admin/ScheduleTab";
import { TimeOffTab } from "@/components/admin/TimeOffTab";
import type { AdminTab, Notify, ToastTone } from "@/components/admin/types";
import { Logo } from "@/components/site/Logo";
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  LogOut,
  Sliders,
  Spinner,
  TrendingUp,
} from "@/components/ui/Icons";
import { formatRupees } from "@/lib/config";
import { formatDateMedium, formatDateLong } from "@/lib/dates";
import type { AdminDashboardData, AdminUser } from "@/lib/types";

interface AdminDashboardProps {
  data: AdminDashboardData;
  user: AdminUser;
}

interface ToastState {
  message: string;
  tone: ToastTone;
}

export function AdminDashboard({ data, user }: AdminDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("schedule");
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback<Notify>((message, tone = "success") => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const res = await fetch("/api/admin/logout", { method: "POST" });
      if (!res.ok) throw new Error("Logout failed");
      router.replace("/admin-login");
      router.refresh();
    } catch {
      notify("Couldn't sign out right now. Please try again.", "error");
      setLoggingOut(false);
    }
  }

  const firstName = user.name.trim().split(/\s+/)[0] || "Operator";
  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    count?: number;
  }> = [
    { id: "schedule", label: "Schedule", icon: Calendar, count: data.bookings.length },
    { id: "timeoff", label: "Time Off", icon: Clock, count: data.blocks.length },
    { id: "earnings", label: "Earnings", icon: TrendingUp },
    { id: "pricing", label: "Pricing", icon: Sliders },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-smoke text-ink">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-t-[3px] border-t-f1 border-b border-b-white/10 bg-ink/95 text-white backdrop-blur-md">
        <div className="wrap flex h-[68px] items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <Logo />
            <span className="hidden border border-white/15 bg-white/[0.04] px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-white/60 sm:inline-block">
              Operator
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 px-2 py-2 text-[13px] font-medium text-white/60 transition-colors hover:text-white md:inline-flex"
            >
              View site
              <ArrowUpRight size={15} />
            </Link>
            <span className="hidden max-w-[180px] truncate text-[12.5px] text-white/45 lg:inline">
              {user.email}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className="inline-flex h-10 items-center gap-2 border border-white/18 px-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-white/80 transition-colors hover:border-white/50 hover:text-white disabled:opacity-50"
            >
              {loggingOut ? <Spinner size={15} /> : <LogOut size={16} />}
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero + tabs */}
      <section className="relative overflow-hidden border-b border-white/10 bg-carbon-grid text-white">
        <div
          className="pointer-events-none absolute -right-12 top-0 hidden h-56 w-56 rotate-12 bg-checker opacity-35 lg:block"
          aria-hidden="true"
        />
        <div className="wrap relative pt-7 sm:pt-9">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow text-white/55">Operator dashboard</p>
              <h1 className="display-xl mt-3 text-[clamp(2.3rem,5vw,3.7rem)]">
                Good to see you, <span className="text-f1">{firstName}.</span>
              </h1>
              <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-white/50">
                <span>{formatDateLong(data.today)}</span>
                <span aria-hidden="true">·</span>
                <span>Times in IST</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">Signed in as {user.email}</span>
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-4 border border-white/12 bg-white/[0.04] px-4 py-3 backdrop-blur">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/45">
                  Today&apos;s completed
                </p>
                <p className="mt-1 font-display text-[2rem] font-black leading-none text-white">
                  {formatRupees(data.earnings.today.amount)}
                </p>
              </div>
              <span className="h-9 w-px bg-white/12" aria-hidden="true" />
              <div className="text-right">
                <p className="font-display text-[2rem] font-black leading-none text-f1-bright">
                  {data.earnings.today.count}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.1em] text-white/45">
                  wash{data.earnings.today.count === 1 ? "" : "es"}
                </p>
              </div>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Dashboard sections"
            className="no-scrollbar -mb-px mt-7 flex gap-0.5 overflow-x-auto"
          >
            {tabs.map((item) => {
              const active = tab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`admin-tab-${item.id}`}
                  aria-selected={active}
                  aria-controls="admin-tab-panel"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3.5 font-display text-[17px] font-bold uppercase leading-none tracking-[0.06em] transition-colors sm:px-5 sm:text-[18px] ${
                    active
                      ? "border-f1 bg-white/[0.06] text-white"
                      : "border-transparent text-white/48 hover:bg-white/[0.03] hover:text-white"
                  }`}
                >
                  <Icon size={18} className={active ? "text-f1-bright" : ""} />
                  {item.label}
                  {typeof item.count === "number" && (
                    <span
                      className={`ml-0.5 inline-flex min-w-[22px] justify-center px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none ${
                        active ? "bg-f1 text-white" : "bg-white/10 text-white/60"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tab content */}
      <main
        id="admin-tab-panel"
        role="tabpanel"
        aria-labelledby={`admin-tab-${tab}`}
        className="wrap flex-1 py-6 sm:py-8"
      >
        {tab === "schedule" && <ScheduleTab data={data} notify={notify} />}
        {tab === "timeoff" && (
          <TimeOffTab key={`${data.date}-${data.today}`} data={data} notify={notify} />
        )}
        {tab === "earnings" && <EarningsTab data={data} notify={notify} />}
        {tab === "pricing" && <PricingTab data={data} notify={notify} />}
      </main>

      <footer className="border-t border-line bg-white">
        <div className="wrap flex flex-col gap-1.5 py-5 text-[12px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>F1 Car Wash · Operator console · Velachery, Chennai</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em]">
            {formatDateMedium(data.today)} · {data.date === data.today ? "Viewing today" : `Viewing ${formatDateMedium(data.date)}`}
          </p>
        </div>
      </footer>

      {/* Toast */}
      {toast && (
        <div
          role={toast.tone === "error" ? "alert" : "status"}
          aria-live={toast.tone === "error" ? "assertive" : "polite"}
          className="fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
        >
          <div className="flex items-start gap-3 border border-white/12 bg-ink px-4 py-3.5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
            <span
              className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center ${
                toast.tone === "error" ? "bg-f1" : "bg-white text-ink"
              }`}
            >
              {toast.tone === "error" ? (
                <AlertCircle size={15} className="text-white" />
              ) : (
                <Check size={15} strokeWidth={2.8} />
              )}
            </span>
            <p className="min-w-0 flex-1 text-[13.5px] font-medium leading-snug">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45 hover:text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
