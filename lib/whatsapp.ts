import { BUSINESS } from "@/lib/config";
import { formatSlotDate } from "@/lib/dates";
import type { AddonSnapshot, PaymentMethod, Quote, VehicleType } from "@/lib/types";
import { VEHICLES } from "@/lib/vehicles";

function addonLine(addons: AddonSnapshot[]): string {
  if (addons.length === 0) return "None";
  return addons
    .map((a) => `${a.name} (+₹${a.price.toLocaleString("en-IN")})`)
    .join(", ");
}

export interface CustomerWhatsAppDetails {
  bookingRef: string;
  customerName: string;
  phone: string;
  vehicleType: VehicleType;
  vehicleNumber: string;
  quote: Quote;
  bookingDate: string;
  slotTime: string;
  address: string;
  paymentMethod: PaymentMethod;
  hasWaterTap: boolean;
  hasPowerSocket: boolean;
}

/** Pre-filled message the customer sends to F1 Car Wash on WhatsApp. */
export function buildCustomerWhatsAppText(d: CustomerWhatsAppDetails): string {
  const v = VEHICLES[d.vehicleType];
  const payment =
    d.paymentMethod === "upi"
      ? `UPI after wash (${BUSINESS.upiId})`
      : "Cash after wash";

  return [
    `*New booking · ${BUSINESS.name}*`,
    `Ref: ${d.bookingRef}`,
    `Name: ${d.customerName}`,
    `Phone: ${d.phone}`,
    `Vehicle: ${v.label} · ${d.vehicleNumber}`,
    `Package: ${d.quote.packageName}`,
    `Add-ons: ${addonLine(d.quote.addons)}`,
    `Slot: ${formatSlotDate(d.bookingDate, d.slotTime)}`,
    `Address: ${d.address}, Velachery, Chennai`,
    `Water tap: ${d.hasWaterTap ? "Yes" : "No"} · Power socket: ${
      d.hasPowerSocket ? "Yes" : "No"
    }`,
    `Total: ₹${d.quote.total.toLocaleString("en-IN")} (${payment})`,
    "",
    "Please confirm my slot. Thanks!",
  ].join("\n");
}

export function buildCustomerWhatsAppUrl(d: CustomerWhatsAppDetails): string {
  const text = encodeURIComponent(buildCustomerWhatsAppText(d));
  return `https://wa.me/${BUSINESS.whatsappNumber}?text=${text}`;
}

/** Pre-filled operator → customer WhatsApp update (used in admin). */
export function buildOperatorWhatsAppUrl(options: {
  phone: string;
  customerName: string;
  bookingRef: string;
  bookingDate: string;
  slotTime: string;
  status: "confirmed" | "on_the_way" | "completed" | "cancelled";
}): string {
  const { phone, customerName, bookingRef, bookingDate, slotTime, status } = options;
  const first = customerName.split(" ")[0] || "there";
  const slot = `${formatSlotDate(bookingDate, slotTime)}`;
  let text: string;
  switch (status) {
    case "on_the_way":
      text = `Hi ${first}, your ${BUSINESS.name} operator is on the way for booking ${bookingRef} (${slot}). See you in a few minutes!`;
      break;
    case "completed":
      text = `Hi ${first}, your wash for booking ${bookingRef} is complete. Hope your ride is gleaming! Thank you for choosing ${BUSINESS.name}.`;
      break;
    case "cancelled":
      text = `Hi ${first}, booking ${bookingRef} for ${slot} has been cancelled. Reply here if you'd like to find another slot.`;
      break;
    default:
      text = `Hi ${first}, your ${BUSINESS.name} booking ${bookingRef} is confirmed for ${slot}. See you then!`;
  }
  const digits = phone.replace(/\D/g, "").slice(-10);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
}

export function buildMapsUrl(address: string): string {
  const query = /velachery/i.test(address)
    ? `${address}, Chennai`
    : `${address}, Velachery, Chennai`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
