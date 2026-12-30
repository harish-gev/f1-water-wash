import { addDaysISO, diffDaysISO, formatDateShort, formatWeekday } from "@/lib/dates";
import type { VehicleType } from "@/lib/types";

/** Build-time public config. Override in .env.local / Vercel env vars. */
function digits(value: string | undefined, fallback: string): string {
  const cleaned = (value ?? "").replace(/\D/g, "");
  return cleaned.length >= 10 ? cleaned : fallback;
}

const whatsappNumber = digits(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER, "919000000000");
const businessPhoneRaw = digits(process.env.NEXT_PUBLIC_BUSINESS_PHONE, "919000000000");

export const BUSINESS = {
  name: "F1 Car Wash",
  legalName: "F1 Car Wash",
  area: "Velachery, Chennai",
  pincode: "600042",
  whatsappNumber,
  businessPhone: `+${businessPhoneRaw}`,
  businessPhoneDisplay: `+91 ${businessPhoneRaw.slice(-10, -5)} ${businessPhoneRaw.slice(-5)}`,
  upiId: process.env.NEXT_PUBLIC_UPI_ID?.trim() || "f1carwash@upi",
  upiName: process.env.NEXT_PUBLIC_UPI_NAME?.trim() || "F1 Car Wash",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000",
} as const;

export function formatRupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function formatIndianPhone(phone: string): string {
  const digitsOnly = phone.replace(/\D/g, "").slice(-10);
  if (digitsOnly.length !== 10) return phone;
  return `+91 ${digitsOnly.slice(0, 5)} ${digitsOnly.slice(5)}`;
}

export function vehicleTypeLabel(type: VehicleType): string {
  switch (type) {
    case "hatchback":
      return "Hatchback";
    case "sedan":
      return "Sedan";
    case "suv":
      return "SUV";
    case "bike":
      return "Bike";
    case "scooter":
      return "Scooter";
  }
}

export const STATUS_META = {
  confirmed: { label: "Confirmed", short: "Confirmed" },
  on_the_way: { label: "On the Way", short: "On the way" },
  completed: { label: "Completed", short: "Completed" },
  cancelled: { label: "Cancelled", short: "Cancelled" },
} as const;

export function dateStripLabel(dateISO: string, todayISO: string): string {
  const diff = diffDaysISO(dateISO, todayISO);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return formatWeekday(dateISO);
}

export function nextDateISO(dateISO: string, days = 1): string {
  return addDaysISO(dateISO, days);
}

export function shortDate(dateISO: string): string {
  return formatDateShort(dateISO);
}
