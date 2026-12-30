import { getMonthRange, getWeekRange } from "@/lib/dates";
import type {
  BookingRecord,
  EarningsSummary,
  PublicBookingSummary,
} from "@/lib/types";
import { VEHICLES } from "@/lib/vehicles";

export type ActiveBookingStatus = "confirmed" | "on_the_way";
export const ACTIVE_BOOKING_STATUSES: ActiveBookingStatus[] = [
  "confirmed",
  "on_the_way",
];

export function computeEarnings(
  completed: Array<{ bookingDate: string; totalAmount: number }>,
  todayISO: string,
): EarningsSummary {
  const week = getWeekRange(todayISO);
  const month = getMonthRange(todayISO);
  const empty = () => ({ amount: 0, count: 0 });
  const summary: EarningsSummary = {
    today: empty(),
    week: empty(),
    month: empty(),
  };

  for (const booking of completed) {
    if (booking.bookingDate === todayISO) {
      summary.today.amount += booking.totalAmount;
      summary.today.count += 1;
    }
    if (booking.bookingDate >= week.start && booking.bookingDate <= week.end) {
      summary.week.amount += booking.totalAmount;
      summary.week.count += 1;
    }
    if (booking.bookingDate >= month.start && booking.bookingDate <= month.end) {
      summary.month.amount += booking.totalAmount;
      summary.month.count += 1;
    }
  }
  return summary;
}

/**
 * Safe projection for the public booking lookup. Deliberately omits phone,
 * full name, address, vehicle number, internal notes and exact timestamps
 * beyond the created day.
 */
export function toPublicBookingSummary(record: BookingRecord): PublicBookingSummary {
  const first = record.customerName.trim().split(/\s+/)[0] ?? "Customer";
  return {
    bookingRef: record.bookingRef,
    firstName: first,
    status: record.status,
    packageName: record.packageName,
    addons: record.addons.map((a) => a.name),
    vehicleType: record.vehicleType,
    bookingDate: record.bookingDate,
    slotTime: record.slotTime,
    paymentMethod: record.paymentMethod,
    totalAmount: record.totalAmount,
    createdAt: record.createdAt,
  };
}

export function bookingMatchesQuery(record: BookingRecord, query: string): boolean {
  const ref = query.trim().toUpperCase();
  const digits = query.replace(/\D/g, "");
  const ten =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;
  if (record.bookingRef.toUpperCase() === ref) return true;
  return /^[6-9]\d{9}$/.test(ten) && record.phone === ten;
}

export function sanitizeCatalogForClient<T>(value: T): T {
  return value;
}

export function vehicleLabel(type: BookingRecord["vehicleType"]): string {
  return VEHICLES[type]?.label ?? type;
}
