import type {
  AdminDashboardData,
  AdminUser,
  AvailabilityResponse,
  BookingConfirmation,
  Catalog,
  NextAvailableSlot,
  PublicBookingSummary,
} from "@/lib/types";
import type {
  BlockInput,
  CreateBookingInput,
  PricingUpdateInput,
} from "@/lib/validation";

export type StoreErrorCode =
  | "SLOT_TAKEN"
  | "SLOT_BLOCKED"
  | "INVALID_PACKAGE"
  | "INVALID_ADDON"
  | "INVALID_VEHICLE"
  | "INVALID_DATE"
  | "INVALID_SLOT"
  | "BLOCK_EXISTS"
  | "NOT_FOUND"
  | "INTERNAL";

export class StoreError extends Error {
  code: StoreErrorCode;
  constructor(code: StoreErrorCode, message: string) {
    super(message);
    this.name = "StoreError";
    this.code = code;
  }
}

export interface DataStore {
  getCatalog(options?: { includeInactive?: boolean }): Promise<Catalog>;
  getAvailability(date: string, durationMinutes: number): Promise<AvailabilityResponse>;
  findNextAvailable(durationMinutes: number, fromDate?: string): Promise<NextAvailableSlot | null>;
  createBooking(input: CreateBookingInput): Promise<BookingConfirmation>;
  trackBookings(query: string): Promise<PublicBookingSummary[]>;
  authenticateAdmin(email: string, password: string): Promise<AdminUser | null>;
  getAdminDashboard(date: string): Promise<AdminDashboardData>;
  updateBookingStatus(id: string, status: BookingConfirmation["status"]): Promise<void>;
  createBlock(input: BlockInput): Promise<void>;
  deleteBlock(id: string): Promise<void>;
  updatePricing(input: PricingUpdateInput): Promise<Catalog>;
  ensureAdminAccount(): Promise<void>;
}
