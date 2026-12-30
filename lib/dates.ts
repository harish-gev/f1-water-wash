import {
  BOOKING_LEAD_MINUTES,
  BOOKING_WINDOW_DAYS,
  DAY_END_MINUTES,
  IST_OFFSET_MINUTES,
  SLOT_START_MINUTES,
  TRAVEL_BUFFER_MINUTES,
} from "@/lib/constants";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Current date & minutes-since-midnight in Asia/Kolkata, independent of host TZ. */
export function getISTNow(now: Date = new Date()): {
  dateISO: string;
  minutes: number;
  year: number;
} {
  const shifted = new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  return {
    dateISO: `${year}-${pad(month)}-${pad(day)}`,
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    year,
  };
}

export function todayIST(now: Date = new Date()): string {
  return getISTNow(now).dateISO;
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function isoToUTCDate(dateISO: string): Date {
  const [y, m, d] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDaysISO(dateISO: string, days: number): string {
  const dt = isoToUTCDate(dateISO);
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(
    dt.getUTCDate(),
  )}`;
}

export function diffDaysISO(a: string, b: string): number {
  return Math.round(
    (isoToUTCDate(a).getTime() - isoToUTCDate(b).getTime()) / 86_400_000,
  );
}

export function weekdayOfISO(dateISO: string): number {
  return isoToUTCDate(dateISO).getUTCDay();
}

export function formatDateLong(dateISO: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(isoToUTCDate(dateISO));
}

export function formatDateMedium(dateISO: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(isoToUTCDate(dateISO));
}

export function formatDateShort(dateISO: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(isoToUTCDate(dateISO));
}

export function formatMonthShort(dateISO: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    timeZone: "UTC",
  }).format(isoToUTCDate(dateISO));
}

export function formatWeekday(dateISO: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    timeZone: "UTC",
  }).format(isoToUTCDate(dateISO));
}

export function formatWeekdayLong(dateISO: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    timeZone: "UTC",
  }).format(isoToUTCDate(dateISO));
}

/** "Today", "Tomorrow", or "Sat, 3 Jan" relative to an IST reference date. */
export function formatRelativeDate(dateISO: string, todayISO: string): string {
  const diff = diffDaysISO(dateISO, todayISO);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `${formatWeekday(dateISO)}, ${formatDateShort(dateISO)}`;
}

export function slotTimeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToSlotTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** "07:00" → "7:00 AM" */
export function formatSlotLabel(time: string): string {
  const [h24, m] = time.split(":").map(Number);
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

/** Normalise Postgres `time` values ("07:00:00") to "07:00". */
export function normalizeTimeValue(value: string): string {
  return value.slice(0, 5);
}

/** Compact, user-friendly date/time line: "Sat, 3 Jan · 9:00 AM" */
export function formatSlotDate(dateISO: string, time: string): string {
  return `${formatWeekday(dateISO)}, ${formatDateShort(dateISO)} · ${formatSlotLabel(
    time,
  )}`;
}

export function generateDateStrip(todayISO: string, days = BOOKING_WINDOW_DAYS): string[] {
  return Array.from({ length: days }, (_, i) => addDaysISO(todayISO, i));
}

/** Monday–Sunday week containing todayISO. */
export function getWeekRange(todayISO: string): { start: string; end: string } {
  const weekday = weekdayOfISO(todayISO); // 0=Sun
  const daysSinceMonday = (weekday + 6) % 7;
  const start = addDaysISO(todayISO, -daysSinceMonday);
  return { start, end: addDaysISO(start, 6) };
}

export function getMonthRange(todayISO: string): { start: string; end: string } {
  const [y, m] = todayISO.split("-").map(Number);
  const start = `${y}-${pad(m)}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start, end: `${y}-${pad(m)}-${pad(lastDay)}` };
}

export function latestBookableDate(todayISO: string): string {
  return addDaysISO(todayISO, BOOKING_WINDOW_DAYS - 1);
}

interface TimeWindow {
  start: number;
  end: number;
}

export function isSlotWithinBookingWindow(
  dateISO: string,
  time: string,
  now: Date = new Date(),
): boolean {
  const { dateISO: today, minutes } = getISTNow(now);
  if (!isISODate(dateISO)) return false;
  if (dateISO < today || dateISO > latestBookableDate(today)) return false;
  const start = slotTimeToMinutes(time);
  if (isNaN(start)) return false;
  if (start < SLOT_START_MINUTES || start > DAY_END_MINUTES) return false;
  if (start + TRAVEL_BUFFER_MINUTES > DAY_END_MINUTES) return false;
  if (dateISO === today && start < minutes + BOOKING_LEAD_MINUTES) return false;
  return true;
}

export type { TimeWindow };
