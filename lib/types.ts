export const VEHICLE_TYPES = [
  "hatchback",
  "sedan",
  "suv",
  "bike",
  "scooter",
] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number];
export type VehicleGroup = "car" | "two_wheeler";
export type AddonAppliesTo = VehicleGroup | "both";

export const BOOKING_STATUSES = [
  "confirmed",
  "on_the_way",
  "completed",
  "cancelled",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_METHODS = ["upi", "cash"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface PackagePrice {
  price: number;
  durationMinutes: number;
}

export interface PackageDef {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  badge: string | null;
  features: Record<VehicleGroup, string[]>;
  prices: Partial<Record<VehicleType, PackagePrice>>;
  active: boolean;
  sortOrder: number;
}

export interface AddonDef {
  slug: string;
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
  appliesTo: AddonAppliesTo;
  active: boolean;
  sortOrder: number;
}

export interface Catalog {
  packages: PackageDef[];
  addons: AddonDef[];
}

export interface AddonSnapshot {
  slug: string;
  name: string;
  price: number;
  durationMinutes: number;
}

export interface Quote {
  vehicleType: VehicleType;
  packageSlug: string;
  packageName: string;
  packagePrice: number;
  addons: AddonSnapshot[];
  addonTotal: number;
  total: number;
  durationMinutes: number;
}

export interface BookingRecord {
  id: string;
  bookingRef: string;
  customerName: string;
  phone: string;
  vehicleType: VehicleType;
  vehicleNumber: string;
  address: string;
  hasWaterTap: boolean;
  hasPowerSocket: boolean;
  packageSlug: string;
  packageName: string;
  packagePrice: number;
  addons: AddonSnapshot[];
  addonSlugs: string[];
  addonTotal: number;
  totalAmount: number;
  durationMinutes: number;
  bookingDate: string;
  slotTime: string;
  paymentMethod: PaymentMethod;
  paymentStatus: "unpaid" | "paid";
  status: BookingStatus;
  notes: string | null;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookingConfirmation {
  bookingRef: string;
  status: BookingStatus;
  packageSlug: string;
  packageName: string;
  packagePrice: number;
  vehicleType: VehicleType;
  addons: AddonSnapshot[];
  addonTotal: number;
  total: number;
  durationMinutes: number;
  bookingDate: string;
  slotTime: string;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export interface BlockRecord {
  id: string;
  blockedDate: string;
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  createdAt: string;
}

export type SlotUnavailableReason =
  | "booked"
  | "buffer"
  | "blocked"
  | "past"
  | "closing";

export interface SlotAvailability {
  time: string;
  label: string;
  available: boolean;
  reason?: SlotUnavailableReason;
}

export interface AvailabilityResponse {
  date: string;
  durationMinutes: number;
  dayBlocked: boolean;
  slots: SlotAvailability[];
}

export interface NextAvailableSlot {
  date: string;
  slotTime: string;
  slotLabel: string;
  dateLabel: string;
  isToday: boolean;
  durationMinutes: number;
}

export interface EarningsPeriod {
  amount: number;
  count: number;
}

export interface EarningsSummary {
  today: EarningsPeriod;
  week: EarningsPeriod;
  month: EarningsPeriod;
}

export interface PublicBookingSummary {
  bookingRef: string;
  firstName: string;
  status: BookingStatus;
  packageName: string;
  addons: string[];
  vehicleType: VehicleType;
  bookingDate: string;
  slotTime: string;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
}

export interface AdminDashboardData {
  date: string;
  today: string;
  bookings: BookingRecord[];
  blocks: BlockRecord[];
  earnings: EarningsSummary;
  catalog: Catalog;
}
