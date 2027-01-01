import { Calendar, CheckCircle, Info, TrendingUp, Wallet } from "@/components/ui/Icons";
import type { Notify } from "@/components/admin/types";
import { formatRupees } from "@/lib/config";
import {
  formatDateLong,
  formatDateMedium,
  getMonthRange,
  getWeekRange,
} from "@/lib/dates";
import type { AdminDashboardData, EarningsPeriod } from "@/lib/types";

interface EarningsTabProps {
  data: AdminDashboardData;
  notify: Notify;
}

function monthLabel(dateISO: string): string {
  const [y, m] = dateISO.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function EarningCard({
  label,
  period,
  rangeLabel,
  icon,
  featured = false,
}: {
  label: string;
  period: EarningsPeriod;
  rangeLabel: string;
  icon: React.ReactNode;
  featured?: boolean;
}) {
  return (
    <article
      className={`relative flex flex-col overflow-hidden border p-5 sm:p-6 ${
        featured
          ? "border-ink bg-ink text-white shadow-[0_22px_50px_rgba(10,10,10,0.16)]"
          : "border-line bg-white text-ink"
      }`}
    >
      <span
        className={`absolute inset-x-0 top-0 h-1 ${featured ? "bg-f1" : "bg-line"}`}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className={`font-mono text-[10px] uppercase tracking-[0.2em] ${
              featured ? "text-white/50" : "text-muted"
            }`}
          >
            {label}
          </p>
          <p className="mt-1.5 text-[12.5px] text-muted">
            {rangeLabel}
          </p>
        </div>
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center ${
            featured ? "bg-f1 text-white" : "bg-smoke text-f1"
          }`}
        >
          {icon}
        </span>
      </div>

      <p className="mt-7 font-display text-[clamp(2.8rem,5vw,3.6rem)] font-black leading-[0.85] tracking-[0.005em]">
        {formatRupees(period.amount)}
      </p>

      <div
        className={`mt-5 flex items-center justify-between gap-3 border-t pt-4 text-[13px] ${
          featured ? "border-white/12 text-white/65" : "border-line text-muted"
        }`}
      >
        <span>Completed washes</span>
        <span
          className={`font-display text-[1.35rem] font-extrabold leading-none ${
            featured ? "text-white" : "text-ink"
          }`}
        >
          {period.count}
        </span>
      </div>
    </article>
  );
}

export function EarningsTab({ data }: EarningsTabProps) {
  const today = data.today;
  const week = getWeekRange(today);
  const month = getMonthRange(today);
  const { earnings } = data;

  const monthCompleted = data.bookings.filter((b) => b.status === "completed").length;

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow text-f1">Earnings summary</p>
          <h2 className="mt-3 font-display text-[clamp(2rem,4vw,2.8rem)] font-extrabold uppercase leading-none tracking-[0.01em]">
            What the wash brought in.
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-muted">
          Live totals as of {formatDateLong(today)}. Amounts use the price locked in when
          each booking was made.
        </p>
      </div>

      <div className="mt-7 grid gap-4 lg:grid-cols-3">
        <EarningCard
          label="Today"
          period={earnings.today}
          rangeLabel={formatDateLong(today)}
          icon={<Wallet size={21} />}
          featured
        />
        <EarningCard
          label="This week"
          period={earnings.week}
          rangeLabel={`Mon ${formatDateMedium(week.start).replace(/^[A-Za-z]+,?\s*/, "")} – ${formatDateMedium(week.end).replace(/^[A-Za-z]+,?\s*/, "")}`}
          icon={<TrendingUp size={21} />}
        />
        <EarningCard
          label="This month"
          period={earnings.month}
          rangeLabel={monthLabel(today)}
          icon={<Calendar size={21} />}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-12">
        <div className="border border-line bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center bg-f1 text-white">
              <CheckCircle size={20} />
            </span>
            <div>
              <h3 className="font-display text-[1.5rem] font-extrabold uppercase leading-none tracking-[0.02em]">
                How earnings are counted
              </h3>
              <p className="mt-1 text-[12.5px] text-muted">
                Simple, cash-flow friendly and easy to reconcile.
              </p>
            </div>
          </div>
          <ul className="mt-5 grid gap-2.5 text-[14px] leading-relaxed text-ink/80 sm:grid-cols-2">
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-f1" aria-hidden="true" />
              A booking counts once you mark it <strong className="font-semibold">Completed</strong>.
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-f1" aria-hidden="true" />
              Totals are grouped by the booking&apos;s wash date, not the payment time.
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-f1" aria-hidden="true" />
              Confirmed, on-the-way and cancelled washes are excluded.
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-f1" aria-hidden="true" />
              Week runs Monday to Sunday; month follows the calendar month.
            </li>
          </ul>
          <p className="mt-5 flex items-start gap-2.5 border-t border-line pt-4 text-[12.5px] leading-relaxed text-muted">
            <Info size={15} className="mt-0.5 shrink-0 text-f1" />
            Marking a booking Completed also sets its payment status to paid. Viewing{" "}
            {formatDateMedium(data.date)}: {monthCompleted} completed wash
            {monthCompleted === 1 ? "" : "es"} on that day&apos;s schedule.
          </p>
        </div>

        <div className="relative overflow-hidden border border-line bg-carbon-grid p-5 text-white sm:p-6 lg:col-span-5">
          <div
            className="pointer-events-none absolute -right-8 -top-8 h-36 w-36 rotate-12 bg-checker opacity-30"
            aria-hidden="true"
          />
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
            Week at a glance
          </p>
          <h3 className="relative mt-3 font-display text-[2rem] font-extrabold uppercase leading-[0.95] tracking-[0.01em]">
            {earnings.week.count > 0 ? (
              <>
                {earnings.week.count} wash{earnings.week.count === 1 ? "" : "es"} down,
                <br />
                <span className="text-f1">more to go.</span>
              </>
            ) : (
              <>
                Fresh week.
                <br />
                <span className="text-f1">Let&apos;s fill it.</span>
              </>
            )}
          </h3>
          <p className="relative mt-3 text-sm leading-relaxed text-white/55">
            Mark each wash Completed from the Schedule tab as you finish it, so your
            daily, weekly and monthly numbers stay accurate.
          </p>
          <div className="relative mt-6 flex items-end justify-between gap-4 border-t border-white/12 pt-4">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/45">
                Average per completed wash this week
              </p>
              <p className="mt-1 font-display text-[2rem] font-black leading-none">
                {earnings.week.count > 0
                  ? formatRupees(Math.round(earnings.week.amount / earnings.week.count))
                  : "—"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
