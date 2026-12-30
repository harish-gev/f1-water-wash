import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";

import { computeAvailability, findFirstAvailable } from "@/lib/availability";
import {
  addDaysISO,
  getISTNow,
  getMonthRange,
  latestBookableDate,
  normalizeTimeValue,
  todayIST,
} from "@/lib/dates";
import { getQuote, normalizeAddonSlugs } from "@/lib/pricing";
import type {
  AddonAppliesTo,
  AddonDef,
  AddonSnapshot,
  AdminDashboardData,
  AdminUser,
  AvailabilityResponse,
  BookingConfirmation,
  BookingRecord,
  BookingStatus,
  Catalog,
  NextAvailableSlot,
  PackageDef,
  PublicBookingSummary,
  VehicleType,
} from "@/lib/types";
import { groupForVehicle } from "@/lib/vehicles";
import type {
  BlockInput,
  CreateBookingInput,
  PricingUpdateInput,
} from "@/lib/validation";
import { normalizePhone } from "@/lib/validation-helpers";
import {
  ACTIVE_BOOKING_STATUSES,
  computeEarnings,
  toPublicBookingSummary,
} from "@/lib/store/shared";
import { StoreError, type DataStore } from "@/lib/store/types";

/* eslint-disable @typescript-eslint/no-explicit-any */

const globalForSupabase = globalThis as typeof globalThis & {
  __f1SupabaseAdmin?: SupabaseClient;
};

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return Boolean(url && key);
}

export function hasPartialSupabaseConfig(): boolean {
  const url = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const key = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  return url !== key;
}

function getSupabaseAdmin(): SupabaseClient {
  if (globalForSupabase.__f1SupabaseAdmin) return globalForSupabase.__f1SupabaseAdmin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new StoreError(
      "INTERNAL",
      "Supabase is not fully configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { "X-Client-Info": "f1-car-wash-web" } },
  });
  globalForSupabase.__f1SupabaseAdmin = client;
  return client;
}

function fail(context: string, error: { message?: string } | null): never {
  console.error(`[supabase:${context}]`, error?.message ?? "unknown error");
  throw new StoreError("INTERNAL", "The booking service is temporarily unavailable. Please try again.");
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function mapAddonSnapshot(value: unknown): AddonSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => ({
      slug: String(item.slug ?? ""),
      name: String(item.name ?? "Add-on"),
      price: Number(item.price ?? 0),
      durationMinutes: Number(item.durationMinutes ?? 0),
    }));
}

function mapPackageRow(row: any): PackageDef {
  return {
    slug: row.slug,
    name: row.name,
    tagline: row.tagline ?? "",
    description: row.description ?? "",
    badge: row.badge ?? null,
    features: {
      car: stringArray(row.features_car),
      two_wheeler: stringArray(row.features_bike),
    },
    prices: {},
    active: Boolean(row.active),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapAddonRow(row: any): AddonDef {
  return {
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
    price: Number(row.price ?? 0),
    durationMinutes: Number(row.duration_minutes ?? 0),
    appliesTo: row.applies_to as AddonAppliesTo,
    active: Boolean(row.active),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function mapBookingRow(row: any): BookingRecord {
  return {
    id: row.id,
    bookingRef: row.booking_ref,
    customerName: row.customer_name,
    phone: row.phone,
    vehicleType: row.vehicle_type as VehicleType,
    vehicleNumber: row.vehicle_number,
    address: row.address,
    hasWaterTap: Boolean(row.has_water_tap),
    hasPowerSocket: Boolean(row.has_power_socket),
    packageSlug: row.package_slug,
    packageName: row.package_name,
    packagePrice: Number(row.package_price ?? 0),
    addons: mapAddonSnapshot(row.addons),
    addonSlugs: Array.isArray(row.addon_slugs) ? row.addon_slugs : [],
    addonTotal: Number(row.addon_total ?? 0),
    totalAmount: Number(row.total_amount ?? 0),
    durationMinutes: Number(row.duration_minutes ?? 0),
    bookingDate: row.booking_date,
    slotTime: normalizeTimeValue(String(row.slot_time ?? "00:00")),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    status: row.status as BookingStatus,
    notes: row.notes ?? null,
    adminNote: row.admin_note ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapBlockRow(row: any) {
  return {
    id: row.id,
    blockedDate: row.blocked_date,
    allDay: Boolean(row.all_day),
    startTime: row.start_time ? normalizeTimeValue(String(row.start_time)) : null,
    endTime: row.end_time ? normalizeTimeValue(String(row.end_time)) : null,
    reason: row.reason ?? null,
    createdAt: row.created_at,
  };
}

function mapRpcBooking(data: any): BookingConfirmation {
  return {
    bookingRef: data.bookingRef ?? data.booking_ref,
    status: data.status,
    packageSlug: data.packageSlug ?? data.package_slug,
    packageName: data.packageName ?? data.package_name,
    packagePrice: Number(data.packagePrice ?? data.package_price ?? 0),
    vehicleType: data.vehicleType ?? data.vehicle_type,
    addons: mapAddonSnapshot(data.addons),
    addonTotal: Number(data.addonTotal ?? data.addon_total ?? 0),
    total: Number(data.total ?? 0),
    durationMinutes: Number(data.durationMinutes ?? data.duration_minutes ?? 0),
    bookingDate: data.bookingDate ?? data.booking_date,
    slotTime: normalizeTimeValue(String(data.slotTime ?? data.slot_time ?? "00:00")),
    paymentMethod: data.paymentMethod ?? data.payment_method,
    createdAt: data.createdAt ?? data.created_at,
  };
}

function mapRpcError(error: { message?: string }): StoreError {
  const message = error.message ?? "";
  if (message.includes("SLOT_TAKEN")) {
    return new StoreError("SLOT_TAKEN", "That slot was just booked. Please pick another time.");
  }
  if (message.includes("SLOT_BLOCKED")) {
    return new StoreError("SLOT_BLOCKED", "That slot is blocked off. Please choose another time.");
  }
  if (message.includes("INVALID_ADDON")) {
    return new StoreError("INVALID_ADDON", "One of the selected add-ons is not available for this vehicle.");
  }
  if (message.includes("INVALID_PACKAGE") || message.includes("INVALID_VEHICLE")) {
    return new StoreError("INVALID_PACKAGE", "That wash package is not available for this vehicle.");
  }
  if (message.includes("INVALID_DATE")) {
    return new StoreError("INVALID_DATE", "That date is outside the booking window.");
  }
  if (message.includes("INVALID_SLOT")) {
    return new StoreError("INVALID_SLOT", "That slot is no longer available. Please pick another time.");
  }
  console.error("[supabase:create_booking]", message);
  return new StoreError("INTERNAL", "We couldn't save your booking. Please try again.");
}

export class SupabaseStore implements DataStore {
  private get db(): SupabaseClient {
    return getSupabaseAdmin();
  }

  async getCatalog(options?: { includeInactive?: boolean }): Promise<Catalog> {
    const includeInactive = Boolean(options?.includeInactive);
    const [packagesRes, pricesRes, addonsRes] = await Promise.all([
      this.db.from("packages").select("*").order("sort_order", { ascending: true }),
      this.db.from("package_prices").select("*"),
      this.db.from("addons").select("*").order("sort_order", { ascending: true }),
    ]);
    if (packagesRes.error) fail("catalog:packages", packagesRes.error);
    if (pricesRes.error) fail("catalog:prices", pricesRes.error);
    if (addonsRes.error) fail("catalog:addons", addonsRes.error);

    const packages = (packagesRes.data ?? [])
      .map(mapPackageRow)
      .filter((p: PackageDef) => includeInactive || p.active);
    const bySlug = new Map(packages.map((p) => [p.slug, p]));
    for (const row of pricesRes.data ?? []) {
      const pkg = bySlug.get(row.package_slug);
      if (!pkg) continue;
      pkg.prices[row.vehicle_type as VehicleType] = {
        price: Number(row.price),
        durationMinutes: Number(row.duration_minutes),
      };
    }
    const addons = (addonsRes.data ?? [])
      .map(mapAddonRow)
      .filter((a: AddonDef) => includeInactive || a.active);

    return { packages, addons };
  }

  async getAvailability(date: string, durationMinutes: number): Promise<AvailabilityResponse> {
    const now = new Date();
    const [busyRes, blocksRes] = await Promise.all([
      this.db
        .from("bookings")
        .select("slot_time, duration_minutes")
        .eq("booking_date", date)
        .in("status", ACTIVE_BOOKING_STATUSES),
      this.db.from("blocked_slots").select("*").eq("blocked_date", date),
    ]);
    if (busyRes.error) fail("availability:bookings", busyRes.error);
    if (blocksRes.error) fail("availability:blocks", blocksRes.error);

    return computeAvailability({
      date,
      durationMinutes,
      busy: (busyRes.data ?? []).map((row: any) => ({
        slotTime: normalizeTimeValue(String(row.slot_time)),
        durationMinutes: Number(row.duration_minutes),
      })),
      blocks: (blocksRes.data ?? []).map(mapBlockRow),
      now,
    });
  }

  async findNextAvailable(durationMinutes: number, fromDate?: string): Promise<NextAvailableSlot | null> {
    const now = new Date();
    const today = getISTNow(now).dateISO;
    const start = fromDate && fromDate > today ? fromDate : today;
    const last = latestBookableDate(today);

    const [busyRes, blocksRes] = await Promise.all([
      this.db
        .from("bookings")
        .select("booking_date, slot_time, duration_minutes")
        .gte("booking_date", start)
        .lte("booking_date", last)
        .in("status", ACTIVE_BOOKING_STATUSES),
      this.db
        .from("blocked_slots")
        .select("*")
        .gte("blocked_date", start)
        .lte("blocked_date", last),
    ]);
    if (busyRes.error) fail("next:bookings", busyRes.error);
    if (blocksRes.error) fail("next:blocks", blocksRes.error);

    const busyByDate = new Map<string, Array<{ slotTime: string; durationMinutes: number }>>();
    for (const row of busyRes.data ?? []) {
      const list = busyByDate.get(row.booking_date) ?? [];
      list.push({
        slotTime: normalizeTimeValue(String(row.slot_time)),
        durationMinutes: Number(row.duration_minutes),
      });
      busyByDate.set(row.booking_date, list);
    }
    const blocksByDate = new Map<string, Array<{ allDay: boolean; startTime: string | null; endTime: string | null }>>();
    for (const row of blocksRes.data ?? []) {
      const mapped = mapBlockRow(row);
      const list = blocksByDate.get(mapped.blockedDate) ?? [];
      list.push({ allDay: mapped.allDay, startTime: mapped.startTime, endTime: mapped.endTime });
      blocksByDate.set(mapped.blockedDate, list);
    }

    return findFirstAvailable({
      todayISO: today,
      fromDate,
      durationMinutes,
      now,
      getDay: (date) => ({
        busy: busyByDate.get(date) ?? [],
        blocks: blocksByDate.get(date) ?? [],
      }),
    });
  }

  async createBooking(input: CreateBookingInput): Promise<BookingConfirmation> {
    // Server-side sanity check so malformed add-ons fail before hitting the RPC.
    const catalog = await this.getCatalog();
    const group = groupForVehicle(input.vehicleType);
    const validAddons = normalizeAddonSlugs(catalog, group, input.addonSlugs);
    if (validAddons.length !== Array.from(new Set(input.addonSlugs)).length) {
      throw new StoreError("INVALID_ADDON", "One of the selected add-ons is not available for this vehicle.");
    }
    if (!getQuote(catalog, input.vehicleType, input.packageSlug, validAddons)) {
      throw new StoreError("INVALID_PACKAGE", "That wash package is not available for this vehicle.");
    }

    const { data, error } = await this.db.rpc("create_booking", {
      p_booking_date: input.bookingDate,
      p_slot_time: input.slotTime,
      p_customer_name: input.customerName,
      p_phone: normalizePhone(input.phone) ?? input.phone,
      p_vehicle_type: input.vehicleType,
      p_vehicle_number: input.vehicleNumber,
      p_address: input.address,
      p_has_water_tap: input.hasWaterTap,
      p_has_power_socket: input.hasPowerSocket,
      p_payment_method: input.paymentMethod,
      p_package_slug: input.packageSlug,
      p_addon_slugs: validAddons,
    });
    if (error) throw mapRpcError(error);
    if (!data) {
      throw new StoreError("INTERNAL", "We couldn't save your booking. Please try again.");
    }
    return mapRpcBooking(data);
  }

  async trackBookings(query: string): Promise<PublicBookingSummary[]> {
    const raw = query.trim();
    if (/^F1-\d{4}-\d{4,6}$/i.test(raw)) {
      const res = await this.db
        .from("bookings")
        .select("*")
        .eq("booking_ref", raw.toUpperCase())
        .limit(5);
      if (res.error) fail("track:ref", res.error);
      return (res.data ?? []).map((row: any) => toPublicBookingSummary(mapBookingRow(row)));
    }
    const phone = normalizePhone(raw);
    if (!phone) return [];
    const res = await this.db
      .from("bookings")
      .select("*")
      .eq("phone", phone)
      .order("created_at", { ascending: false })
      .limit(5);
    if (res.error) fail("track:phone", res.error);
    return (res.data ?? []).map((row: any) => toPublicBookingSummary(mapBookingRow(row)));
  }

  async ensureAdminAccount(): Promise<void> {
    const { count, error } = await this.db
      .from("admin_users")
      .select("id", { count: "exact", head: true });
    if (error) fail("admin:count", error);
    if ((count ?? 0) > 0) return;

    const email = (process.env.ADMIN_EMAIL || "admin@f1carwash.in").trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || "F1CarWash@2026";
    const name = process.env.ADMIN_NAME || "Velachery Operator";
    if (password.length < 8) {
      throw new StoreError("INTERNAL", "ADMIN_PASSWORD must be at least 8 characters.");
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const { error: insertError } = await this.db.from("admin_users").insert({
      email,
      name,
      password_hash: passwordHash,
    });
    if (insertError && insertError.code !== "23505") fail("admin:seed", insertError);
  }

  async authenticateAdmin(email: string, password: string): Promise<AdminUser | null> {
    const res = await this.db
      .from("admin_users")
      .select("id, email, name, password_hash")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();
    if (res.error) fail("auth:lookup", res.error);
    const row = res.data;
    if (!row) {
      await bcrypt.compare(password, "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy");
      return null;
    }
    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) return null;
    return { id: row.id, email: row.email, name: row.name };
  }

  async getAdminDashboard(date: string): Promise<AdminDashboardData> {
    const today = todayIST();
    const month = getMonthRange(today);
    const [bookingsRes, blocksRes, completedRes, catalog] = await Promise.all([
      this.db
        .from("bookings")
        .select("*")
        .eq("booking_date", date)
        .order("slot_time", { ascending: true })
        .order("created_at", { ascending: true }),
      this.db
        .from("blocked_slots")
        .select("*")
        .gte("blocked_date", addDaysISO(today, -1))
        .order("blocked_date", { ascending: true })
        .order("all_day", { ascending: false })
        .order("start_time", { ascending: true, nullsFirst: true }),
      this.db
        .from("bookings")
        .select("booking_date, total_amount")
        .eq("status", "completed")
        .gte("booking_date", month.start)
        .lte("booking_date", month.end),
      this.getCatalog({ includeInactive: true }),
    ]);
    if (bookingsRes.error) fail("admin:bookings", bookingsRes.error);
    if (blocksRes.error) fail("admin:blocks", blocksRes.error);
    if (completedRes.error) fail("admin:earnings", completedRes.error);

    return {
      date,
      today,
      bookings: (bookingsRes.data ?? []).map(mapBookingRow),
      blocks: (blocksRes.data ?? []).map(mapBlockRow),
      earnings: computeEarnings(
        (completedRes.data ?? []).map((row: any) => ({
          bookingDate: row.booking_date,
          totalAmount: Number(row.total_amount),
        })),
        today,
      ),
      catalog,
    };
  }

  async updateBookingStatus(id: string, status: BookingStatus): Promise<void> {
    const patch: Record<string, unknown> = { status };
    if (status === "completed") patch.payment_status = "paid";
    const res = await this.db
      .from("bookings")
      .update(patch)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (res.error) {
      if (res.error.code === "22P02") throw new StoreError("NOT_FOUND", "Booking not found.");
      fail("admin:status", res.error);
    }
    if (!res.data) throw new StoreError("NOT_FOUND", "Booking not found.");
  }

  async createBlock(input: BlockInput): Promise<void> {
    if (input.date < todayIST()) {
      throw new StoreError("INVALID_DATE", "You can only block today or an upcoming date.");
    }
    const res = await this.db
      .from("blocked_slots")
      .insert({
        blocked_date: input.date,
        all_day: input.allDay,
        start_time: input.allDay ? null : (input.startTime ?? null),
        end_time: input.allDay ? null : (input.endTime ?? null),
        reason: input.reason?.trim() ? input.reason.trim() : null,
      })
      .select("id")
      .single();
    if (res.error) {
      if (res.error.code === "23505") {
        throw new StoreError("BLOCK_EXISTS", "That full day is already blocked.");
      }
      fail("admin:block", res.error);
    }
  }

  async deleteBlock(id: string): Promise<void> {
    const res = await this.db
      .from("blocked_slots")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (res.error) {
      if (res.error.code === "22P02") throw new StoreError("NOT_FOUND", "Block not found.");
      fail("admin:unblock", res.error);
    }
    if (!res.data) throw new StoreError("NOT_FOUND", "Block not found.");
  }

  async updatePricing(input: PricingUpdateInput): Promise<Catalog> {
    for (const row of input.packages) {
      const res = await this.db.from("package_prices").upsert(
        {
          package_slug: row.slug,
          vehicle_type: row.vehicleType,
          price: row.price,
          duration_minutes: row.durationMinutes,
        },
        { onConflict: "package_slug,vehicle_type" },
      );
      if (res.error) {
        if (res.error.code === "23503") {
          throw new StoreError("INVALID_PACKAGE", `Unknown package: ${row.slug}`);
        }
        fail("admin:pricing", res.error);
      }
    }
    for (const row of input.addons) {
      const res = await this.db
        .from("addons")
        .update({
          price: row.price,
          duration_minutes: row.durationMinutes,
          active: row.active,
        })
        .eq("slug", row.slug)
        .select("slug")
        .maybeSingle();
      if (res.error) fail("admin:addon-pricing", res.error);
      if (!res.data) throw new StoreError("INVALID_ADDON", `Unknown add-on: ${row.slug}`);
    }
    return this.getCatalog({ includeInactive: true });
  }
}
