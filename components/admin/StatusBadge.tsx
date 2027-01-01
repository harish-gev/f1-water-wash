import { STATUS_META } from "@/lib/config";
import type { BookingStatus } from "@/lib/types";

const STYLES: Record<BookingStatus, { box: string; dot: string }> = {
  confirmed: {
    box: "border-f1/30 bg-[#FFF3F3] text-f1",
    dot: "bg-f1",
  },
  on_the_way: {
    box: "border-ink bg-ink text-white",
    dot: "bg-f1-bright",
  },
  completed: {
    box: "border-emerald-700/25 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-600",
  },
  cancelled: {
    box: "border-line bg-smoke text-muted",
    dot: "bg-silver",
  },
};

export function StatusBadge({
  status,
  size = "md",
}: {
  status: BookingStatus;
  size?: "sm" | "md";
}) {
  const style = STYLES[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 border font-display font-bold uppercase leading-none tracking-[0.09em] ${
        size === "sm" ? "px-2 py-1 text-[11.5px]" : "px-2.5 py-1.5 text-[13px]"
      } ${style.box}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {STATUS_META[status].label}
    </span>
  );
}
