import "server-only";

import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import bcrypt from "bcryptjs";

import { computeAvailability, findFirstAvailable } from "@/lib/availability";
import { DEFAULT_ADDONS, DEFAULT_PACKAGES } from "@/lib/catalog";
import {
  SLOT_TIMES,
  SLOT_STEP_MINUTES,
  TRAVEL_BUFFER_MINUTES,
  BOOKING_WINDOW_DAYS,
} from "@/lib/constants";
import {
  addDaysISO,
  formatSlotLabel,
  formatRelativeDate,
  getISTNow,
  getMonthRange,
  isISODate,
  latestBookableDate,
  normalizeTimeValue,
  slotTimeToMinutes,
  todayIST,
} from "@/lib/dates";
import { getQuote, normalizeAddonSlugs } from "@/lib/pricing";
import type {
  AdminDashboardData,
  AdminUser,
  AvailabilityResponse,
  BookingConfirmation,
  BookingRecord,
  BookingStatus,
  Catalog,
  NextAvailableSlot,
  PublicBookingSummary,
} from "@/lib/types";
import { groupForVehicle } from "@/lib/vehicles";
import type {
  BlockInput,
  CreateBookingInput,
  PricingUpdateInput,
} from "@/lib/validation";
import { normalizePhone } from "@/lib/validation-helpers";
import { ACTIVE_BOOKING_STATUSES, computeEarnings, toPublicBookingSummary } from "@/lib/store/shared";
import { StoreError, type DataStore } from "@/lib/store/types";

interface LocalAdmin {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

interface LocalDb {
  version: 1;
  adminUsers: LocalAdmin[];
  packages: Catalog["packages"];
  addons: Catalog["addons"];
  bookings: BookingRecord[];
  blocks: AdminDashboardData["blocks"];
  counters: Record<string, number>;
}

/**
 * Local JSON fallback. Only durable on a normal long-running local server.
 * On serverless hosts (Vercel/Lambda) the project directory is read-only, so
 * writes go to the OS temp directory instead. That keeps previews functional
 * but is per-instance and ephemeral — production persistence requires Supabase.
 */
const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME,
);
const DB_DIR =
  process.env.F1_LOCAL_DATA_DIR?.trim() ||
  (IS_SERVERLESS
    ? path.join(os.tmpdir(), "f1-car-wash-data")
    : path.join(process.cwd(), ".data"));
const DB_PATH = path.join(DB_DIR, "local-db.json");

const globalLock = globalThis as typeof globalThis & {
  __f1LocalLock?: Promise<void>;
};

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const previous = globalLock.__f1LocalLock ?? Promise.resolve();
  let release!: () => void;
  globalLock.__f1LocalLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  return previous.then(fn).finally(() => release());
}

function createEmptyDb(): LocalDb {
  return {
    version: 1,
    adminUsers: [],
    packages: structuredClone(DEFAULT_PACKAGES),
    addons: structuredClone(DEFAULT_ADDONS),
    bookings: [],
    blocks: [],
    counters: {},
  };
}

async function readDbFile(): Promise<LocalDb | null> {
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as LocalDb;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.bookings)) {
      throw new Error("Local database file is corrupted.");
    }
    return parsed;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function writeDbFile(db: LocalDb): Promise<void> {
  await fs.mkdir(DB_DIR, { recursive: true });
  const tmp = path.join(DB_DIR, `.local-db.${process.pid}.${Date.now()}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  try {
    await fs.rename(tmp, DB_PATH);
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf8");
    await fs.rm(tmp, { force: true }).catch(() => undefined);
  }
}

async function seedAdmin(db: LocalDb): Promise<void> {
  if (db.adminUsers.length > 0) return;
  const email = (process.env.ADMIN_EMAIL || "admin@f1carwash.in").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "F1CarWash@2026";
  const name = process.env.ADMIN_NAME || "Velachery Operator";
  const passwordHash = await bcrypt.hash(password, 10);
  db.adminUsers.push({
    id: crypto.randomUUID(),
    email,
    name,
    passwordHash,
    createdAt: new Date().toISOString(),
  });
}

async function loadForWrite(): Promise<LocalDb> {
  const existing = await readDbFile();
  const db = existing ?? createEmptyDb();
  if (!Array.isArray(db.packages) || db.packages.length === 0) {
    db.packages = structuredClone(DEFAULT_PACKAGES);
  }
  if (!Array.isArray(db.addons) || db.addons.length === 0) {
    db.addons = structuredClone(DEFAULT_ADDONS);
  }
  if (!Array.isArray(db.blocks)) db.blocks = [];
  if (!db.counters) db.counters = {};
  if (!Array.isArray(db.adminUsers) || db.adminUsers.length === 0) {
    db.adminUsers = [];
    await seedAdmin(db);
  }
  return db;
}

async function ensureDb(): Promise<LocalDb> {
  const existing = await readDbFile();
  if (existing && existing.adminUsers?.length > 0) return existing;
  return withLock(async () => {
    const db = await loadForWrite();
    await writeDbFile(db);
    return db;
  });
}

function catalogOf(db: LocalDb, includeInactive = false): Catalog {
  return {
    packages: (includeInactive ? db.packages : db.packages.filter((p) => p.active))
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => structuredClone(p)),
    addons: (includeInactive ? db.addons : db.addons.filter((a) => a.active))
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((a) => structuredClone(a)),
  };
}

function busyFor(db: LocalDb, date: string) {
  return db.bookings
    .filter(
      (b) =>
        b.bookingDate === date &&
        ACTIVE_BOOKING_STATUSES.includes(b.status as (typeof ACTIVE_BOOKING_STATUSES)[number]),
    )
    .map((b) => ({ slotTime: b.slotTime, durationMinutes: b.durationMinutes }));
}

function blocksFor(db: LocalDb, date: string) {
  return db.blocks
    .filter((b) => b.blockedDate === date)
    .map((b) => ({
      allDay: b.allDay,
      startTime: b.startTime,
      endTime: b.endTime,
    }));
}

function availabilityFor(db: LocalDb, date: string, durationMinutes: number, now = new Date()): AvailabilityResponse {
  return computeAvailability({
    date,
    durationMinutes,
    busy: busyFor(db, date),
    blocks: blocksFor(db, date),
    now,
  });
}

function toConfirmation(booking: BookingRecord): BookingConfirmation {
  return {
    bookingRef: booking.bookingRef,
    status: booking.status,
    packageSlug: booking.packageSlug,
    packageName: booking.packageName,
    packagePrice: booking.packagePrice,
    vehicleType: booking.vehicleType,
    addons: booking.addons,
    addonTotal: booking.addonTotal,
    total: booking.totalAmount,
    durationMinutes: booking.durationMinutes,
    bookingDate: booking.bookingDate,
    slotTime: booking.slotTime,
    paymentMethod: booking.paymentMethod,
    createdAt: booking.createdAt,
  };
}

function sortBlocks(blocks: LocalDb["blocks"]) {
  return blocks.slice().sort((a, b) => {
    const dateCmp = a.blockedDate.localeCompare(b.blockedDate);
    if (dateCmp !== 0) return dateCmp;
    if (a.allDay && !b.allDay) return -1;
    if (!a.allDay && b.allDay) return 1;
    return (a.startTime ?? "").localeCompare(b.startTime ?? "");
  });
}

export class LocalStore implements DataStore {
  async getCatalog(options?: { includeInactive?: boolean }): Promise<Catalog> {
    const db = await ensureDb();
    return catalogOf(db, Boolean(options?.includeInactive));
  }

  async ensureAdminAccount(): Promise<void> {
    await ensureDb();
  }

  async getAvailability(date: string, durationMinutes: number): Promise<AvailabilityResponse> {
    const db = await ensureDb();
    return availabilityFor(db, date, durationMinutes);
  }

  async findNextAvailable(durationMinutes: number, fromDate?: string): Promise<NextAvailableSlot | null> {
    const db = await ensureDb();
    const now = new Date();
    const todayISO = getISTNow(now).dateISO;
    return findFirstAvailable({
      todayISO,
      fromDate,
      durationMinutes,
      now,
      getDay: (date) => ({ busy: busyFor(db, date), blocks: blocksFor(db, date) }),
    });
  }

  async createBooking(input: CreateBookingInput): Promise<BookingConfirmation> {
    return withLock(async () => {
      const db = await loadForWrite();
      const now = new Date();
      const { dateISO: today, year } = getISTNow(now);
      const group = groupForVehicle(input.vehicleType);

      const catalog = catalogOf(db, true);
      const quote = getQuote(catalog, input.vehicleType, input.packageSlug, input.addonSlugs);
      if (!quote) {
        throw new StoreError("INVALID_PACKAGE", "That wash package is not available for this vehicle.");
      }
      const validAddonSlugs = normalizeAddonSlugs(catalog, group, input.addonSlugs);
      if (validAddonSlugs.length !== Array.from(new Set(input.addonSlugs)).length) {
        throw new StoreError("INVALID_ADDON", "One of the selected add-ons is not available for this vehicle.");
      }

      if (!isISODate(input.bookingDate)) {
        throw new StoreError("INVALID_DATE", "Choose a valid booking date.");
      }
      if (
        input.bookingDate < today ||
        input.bookingDate > latestBookableDate(today)
      ) {
        throw new StoreError("INVALID_DATE", "That date is outside the booking window.");
      }
      if (
        !SLOT_TIMES.includes(input.slotTime) ||
        (slotTimeToMinutes(input.slotTime) - slotTimeToMinutes(SLOT_TIMES[0])) %
          SLOT_STEP_MINUTES !==
          0
      ) {
        throw new StoreError("INVALID_SLOT", "Choose a valid time slot.");
      }

      const availability = availabilityFor(db, input.bookingDate, quote.durationMinutes, now);
      const slot = availability.slots.find((s) => s.time === input.slotTime);
      if (!slot || !slot.available) {
        if (slot?.reason === "blocked") {
          throw new StoreError("SLOT_BLOCKED", "That slot is blocked off. Please choose another time.");
        }
        if (slot?.reason === "booked" || slot?.reason === "buffer") {
          throw new StoreError("SLOT_TAKEN", "That slot was just booked. Please pick another time.");
        }
        throw new StoreError("INVALID_SLOT", "That slot is no longer available. Please pick another time.");
      }

      const nextNumber = (db.counters[String(year)] ?? 0) + 1;
      db.counters[String(year)] = nextNumber;
      const bookingRef = `F1-${year}-${String(nextNumber).padStart(4, "0")}`;
      const iso = now.toISOString();

      const booking: BookingRecord = {
        id: crypto.randomUUID(),
        bookingRef,
        customerName: input.customerName.trim(),
        phone: normalizePhone(input.phone) ?? input.phone,
        vehicleType: input.vehicleType,
        vehicleNumber: input.vehicleNumber,
        address: input.address.trim(),
        hasWaterTap: input.hasWaterTap,
        hasPowerSocket: input.hasPowerSocket,
        packageSlug: quote.packageSlug,
        packageName: quote.packageName,
        packagePrice: quote.packagePrice,
        addons: quote.addons,
        addonSlugs: quote.addons.map((a) => a.slug),
        addonTotal: quote.addonTotal,
        totalAmount: quote.total,
        durationMinutes: quote.durationMinutes,
        bookingDate: input.bookingDate,
        slotTime: input.slotTime,
        paymentMethod: input.paymentMethod,
        paymentStatus: "unpaid",
        status: "confirmed",
        notes: null,
        adminNote: null,
        createdAt: iso,
        updatedAt: iso,
      };
      db.bookings.push(booking);
      await writeDbFile(db);
      return toConfirmation(booking);
    });
  }

  async trackBookings(query: string): Promise<PublicBookingSummary[]> {
    const db = await ensureDb();
    const raw = query.trim();
    if (/^F1-\d{4}-\d{4,6}$/i.test(raw)) {
      const ref = raw.toUpperCase();
      return db.bookings
        .filter((b) => b.bookingRef.toUpperCase() === ref)
        .slice(0, 5)
        .map(toPublicBookingSummary);
    }
    const phone = normalizePhone(raw);
    if (!phone) return [];
    return db.bookings
      .filter((b) => b.phone === phone)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .map(toPublicBookingSummary);
  }

  async authenticateAdmin(email: string, password: string): Promise<AdminUser | null> {
    const db = await ensureDb();
    const user = db.adminUsers.find((u) => u.email === email.trim().toLowerCase());
    if (!user) {
      // Spend comparable time so missing accounts aren't trivially enumerable.
      await bcrypt.compare(password, "$2a$10$CwTycUXWue0Thq9StjUM0uJ8R0VQxqDqk1Wl2cQeD1tG0e3xqY1nO");
      return null;
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return null;
    return { id: user.id, email: user.email, name: user.name };
  }

  async getAdminDashboard(date: string): Promise<AdminDashboardData> {
    const db = await ensureDb();
    const now = new Date();
    const today = todayIST(now);
    const bookings = db.bookings
      .filter((b) => b.bookingDate === date)
      .sort((a, b) =>
        a.slotTime === b.slotTime
          ? a.createdAt.localeCompare(b.createdAt)
          : a.slotTime.localeCompare(b.slotTime),
      )
      .map((b) => structuredClone(b));
    const blocks = sortBlocks(
      db.blocks.filter((b) => b.blockedDate >= addDaysISO(today, -1)),
    ).map((b) => structuredClone(b));

    const month = getMonthRange(today);
    const completed = db.bookings
      .filter(
        (b) =>
          b.status === "completed" &&
          b.bookingDate >= month.start &&
          b.bookingDate <= month.end,
      )
      .map((b) => ({ bookingDate: b.bookingDate, totalAmount: b.totalAmount }));

    return {
      date,
      today,
      bookings,
      blocks,
      earnings: computeEarnings(completed, today),
      catalog: catalogOf(db, true),
    };
  }

  async updateBookingStatus(id: string, status: BookingStatus): Promise<void> {
    await withLock(async () => {
      const db = await loadForWrite();
      const booking = db.bookings.find((b) => b.id === id);
      if (!booking) throw new StoreError("NOT_FOUND", "Booking not found.");
      booking.status = status;
      booking.updatedAt = new Date().toISOString();
      if (status === "completed") booking.paymentStatus = "paid";
      await writeDbFile(db);
    });
  }

  async createBlock(input: BlockInput): Promise<void> {
    await withLock(async () => {
      const db = await loadForWrite();
      const today = todayIST();
      if (input.date < today) {
        throw new StoreError("INVALID_DATE", "You can only block today or an upcoming date.");
      }
      if (input.allDay && db.blocks.some((b) => b.blockedDate === input.date && b.allDay)) {
        throw new StoreError("BLOCK_EXISTS", "That full day is already blocked.");
      }
      db.blocks.push({
        id: crypto.randomUUID(),
        blockedDate: input.date,
        allDay: input.allDay,
        startTime: input.allDay ? null : (input.startTime ?? null),
        endTime: input.allDay ? null : (input.endTime ?? null),
        reason: input.reason?.trim() ? input.reason.trim() : null,
        createdAt: new Date().toISOString(),
      });
      await writeDbFile(db);
    });
  }

  async deleteBlock(id: string): Promise<void> {
    await withLock(async () => {
      const db = await loadForWrite();
      const idx = db.blocks.findIndex((b) => b.id === id);
      if (idx === -1) throw new StoreError("NOT_FOUND", "Block not found.");
      db.blocks.splice(idx, 1);
      await writeDbFile(db);
    });
  }

  async updatePricing(input: PricingUpdateInput): Promise<Catalog> {
    return withLock(async () => {
      const db = await loadForWrite();
      for (const row of input.packages) {
        const pkg = db.packages.find((p) => p.slug === row.slug);
        if (!pkg) throw new StoreError("INVALID_PACKAGE", `Unknown package: ${row.slug}`);
        pkg.prices[row.vehicleType] = {
          price: row.price,
          durationMinutes: row.durationMinutes,
        };
      }
      for (const row of input.addons) {
        const addon = db.addons.find((a) => a.slug === row.slug);
        if (!addon) throw new StoreError("INVALID_ADDON", `Unknown add-on: ${row.slug}`);
        addon.price = row.price;
        addon.durationMinutes = row.durationMinutes;
        addon.active = row.active;
      }
      await writeDbFile(db);
      return catalogOf(db, true);
    });
  }
}
