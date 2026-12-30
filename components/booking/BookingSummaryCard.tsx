import { Calendar, Check, Clock, Shield } from "@/components/ui/Icons";
import { formatDuration, formatRupees, vehicleTypeLabel } from "@/lib/config";
import { formatSlotDate } from "@/lib/dates";
import type { Quote } from "@/lib/types";

interface BookingSummaryCardProps {
  quote: Quote;
  bookingDate?: string;
  slotTime?: string;
  className?: string;
}

export function BookingSummaryCard({
  quote,
  bookingDate,
  slotTime,
  className = "",
}: BookingSummaryCardProps) {
  const hasSlot = Boolean(bookingDate && slotTime);
  return (
    <div
      className={`relative overflow-hidden border border-white/12 bg-ink text-white ${className}`}
    >
      <div className="h-1 bg-f1" aria-hidden="true" />
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
            Your wash
          </p>
          <span className="border border-white/15 bg-white/[0.04] px-2.5 py-1 font-display text-[13px] font-bold uppercase leading-none tracking-[0.1em] text-white/80">
            {vehicleTypeLabel(quote.vehicleType)}
          </span>
        </div>

        <h3 className="mt-4 font-display text-[2.15rem] font-extrabold uppercase leading-[0.92] tracking-[0.01em]">
          {quote.packageName}
        </h3>
        <p className="mt-2 text-sm text-white/50">
          {quote.addons.length > 0
            ? `${quote.addons.length} add-on${quote.addons.length > 1 ? "s" : ""} selected`
            : "No add-ons selected"}
        </p>

        {quote.addons.length > 0 && (
          <ul className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
            {quote.addons.map((addon) => (
              <li key={addon.slug} className="flex items-start justify-between gap-4 text-sm">
                <span className="flex items-start gap-2.5 text-white/75">
                  <Check size={14} className="mt-1 shrink-0 text-f1-bright" />
                  {addon.name}
                </span>
                <span className="shrink-0 font-medium text-white/85">
                  +{formatRupees(addon.price)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <dl className="mt-5 space-y-2 border-t border-white/10 pt-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-white/50">Package</dt>
            <dd className="font-medium text-white/85">{formatRupees(quote.packagePrice)}</dd>
          </div>
          {quote.addonTotal > 0 && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-white/50">Add-ons</dt>
              <dd className="font-medium text-white/85">+{formatRupees(quote.addonTotal)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-white/50">
              <Clock size={14} />
              Estimated wash time
            </dt>
            <dd className="font-medium text-white/85">{formatDuration(quote.durationMinutes)}</dd>
          </div>
        </dl>

        {hasSlot && (
          <div className="mt-4 flex items-center gap-2.5 border-t border-white/10 pt-4 text-sm text-white/75">
            <Calendar size={15} className="shrink-0 text-f1-bright" />
            <span>{formatSlotDate(bookingDate!, slotTime!)}</span>
          </div>
        )}

        <div className="mt-5 flex items-end justify-between gap-4 border-t border-white/10 pt-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
              Total
            </p>
            <p className="mt-1 text-xs text-white/50">Pay after the wash</p>
          </div>
          <p className="font-display text-[3.3rem] font-black leading-[0.8] tracking-[0.01em] text-white">
            {formatRupees(quote.total)}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2.5 border-t border-white/10 bg-white/[0.03] px-5 py-3.5 text-[12px] leading-relaxed text-white/48 sm:px-6">
        <Shield size={15} className="mt-0.5 shrink-0 text-f1-bright" />
        No prepayment. A 30-minute travel buffer is built into every slot.
      </div>
    </div>
  );
}
