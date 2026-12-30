import { z } from "zod";
import {
  BLOCK_TIME_OPTIONS,
  BUSINESS_TIME_LABEL,
  SLOT_START_MINUTES,
} from "@/lib/constants";
import { isValidTime, minutesFromTime } from "@/lib/validation-helpers";

export { normalizePhone, normalizeVehicleNumber, normalizeQuery, normalizeRef } from "@/lib/validation-helpers";

const NAME_RE = /^[A-Za-z][A-Za-z .'-]*$/;
const VEHICLE_RE = /^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{6,15}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const vehicleTypeSchema = z.enum([
  "hatchback",
  "sedan",
  "suv",
  "bike",
  "scooter",
]);

export const paymentMethodSchema = z.enum(["upi", "cash"]);

export const bookingStatusSchema = z.enum([
  "confirmed",
  "on_the_way",
  "completed",
  "cancelled",
]);

function phoneField() {
  return z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .max(16, "Enter a valid 10-digit mobile number")
    .refine((value) => {
      const digits = value.replace(/\D/g, "");
      const ten =
        digits.length === 12 && digits.startsWith("91")
          ? digits.slice(2)
          : digits.length === 11 && digits.startsWith("0")
            ? digits.slice(1)
            : digits;
      return /^[6-9]\d{9}$/.test(ten);
    }, "Enter a valid 10-digit Indian mobile number");
}

const detailsShape = {
  customerName: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(70, "Name is too long")
    .regex(NAME_RE, "Use letters, spaces, dots or hyphens only"),
  phone: phoneField(),
  vehicleNumber: z
    .string()
    .trim()
    .min(1, "Vehicle number is required")
    .transform((value) => value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())
    .refine(
      (value) => VEHICLE_RE.test(value),
      "Enter a valid vehicle number, e.g. TN09AB1234",
    ),
  address: z
    .string()
    .trim()
    .min(12, "Add your flat / door no, street and area")
    .max(240, "Address is too long"),
  hasWaterTap: z.boolean(),
  hasPowerSocket: z.boolean(),
  paymentMethod: paymentMethodSchema,
};

/** Client-side details step schema (also reused by tests). */
export const bookingDetailsSchema = z.object(detailsShape);
export type BookingDetailsInput = z.infer<typeof bookingDetailsSchema>;

/** Full server-side payload accepted by POST /api/bookings. */
export const createBookingSchema = z
  .object({
    ...detailsShape,
    bookingDate: z
      .string()
      .regex(DATE_RE, "Choose a valid booking date")
      .refine((value) => {
        const [y, m, d] = value.split("-").map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return (
          dt.getUTCFullYear() === y &&
          dt.getUTCMonth() === m - 1 &&
          dt.getUTCDate() === d
        );
      }, "Invalid calendar date"),
    slotTime: z.string().regex(TIME_RE, "Choose a valid time slot"),
    vehicleType: vehicleTypeSchema,
    packageSlug: z.string().trim().min(1, "Choose a wash package").max(60),
    addonSlugs: z
      .array(z.string().trim().min(1).max(60))
      .max(10, "Too many add-ons selected")
      .default([]),
  })
  .strict();
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const availabilityQuerySchema = z.object({
  date: z
    .string()
    .regex(DATE_RE, "Date must be in YYYY-MM-DD format")
    .refine((value) => {
      const [y, m, d] = value.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return (
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d
      );
    }, "Invalid calendar date"),
  duration: z.coerce.number().int().min(15).max(240).optional(),
});

export const nextSlotQuerySchema = z.object({
  duration: z.coerce.number().int().min(15).max(240).optional(),
  from: z.string().regex(DATE_RE).optional(),
});

export const trackSchema = z.object({
  query: z
    .string()
    .trim()
    .min(5, "Enter your booking ID or 10-digit mobile number")
    .max(40, "That doesn't look like a booking ID or mobile number")
    .refine(
      (value) =>
        /^F1-\d{4}-\d{4,6}$/i.test(value) ||
        /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/.test(value.replace(/[\s-]/g, "")) ||
        /^[6-9]\d{9}$/.test(value.replace(/[\s-()]/g, "")),
      "Enter a booking ID like F1-2026-0001 or a valid 10-digit mobile number",
    ),
});
export type TrackInput = z.infer<typeof trackSchema>;

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(160),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const statusUpdateSchema = z
  .object({ status: bookingStatusSchema })
  .strict();

const blockBaseSchema = z
  .object({
    date: z.string().regex(DATE_RE, "Choose a valid date"),
    allDay: z.boolean(),
    startTime: z.string().regex(TIME_RE, "Invalid start time").nullable().optional(),
    endTime: z.string().regex(TIME_RE, "Invalid end time").nullable().optional(),
    reason: z.string().trim().max(120, "Keep the reason under 120 characters").optional(),
  })
  .strict();

export const blockSchema = blockBaseSchema.superRefine((value, ctx) => {
  const [y, m, d] = value.date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    ctx.addIssue({ code: "custom", path: ["date"], message: "Invalid calendar date" });
  }
  if (value.allDay) return;
  const allowed = new Set(BLOCK_TIME_OPTIONS);
  if (!value.startTime || !allowed.has(value.startTime)) {
    ctx.addIssue({
      code: "custom",
      path: ["startTime"],
      message: "Choose a start time between 7:00 AM and 8:00 PM",
    });
    return;
  }
  if (!value.endTime || !allowed.has(value.endTime)) {
    ctx.addIssue({
      code: "custom",
      path: ["endTime"],
      message: `Choose an end time between 7:00 AM and 8:00 PM`,
    });
    return;
  }
  if (!isValidTime(value.startTime) || !isValidTime(value.endTime)) {
    ctx.addIssue({ code: "custom", path: ["endTime"], message: "Invalid time" });
    return;
  }
  const start = minutesFromTime(value.startTime);
  const end = minutesFromTime(value.endTime);
  if (start < SLOT_START_MINUTES) {
    ctx.addIssue({
      code: "custom",
      path: ["startTime"],
      message: `Blocks can start from 7:00 AM (${BUSINESS_TIME_LABEL})`,
    });
  }
  if (end <= start) {
    ctx.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time must be after the start time",
    });
  }
  if (end > 20 * 60) {
    ctx.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "Blocks must end by 8:00 PM",
    });
  }
});
export type BlockInput = z.infer<typeof blockSchema>;

const priceRowSchema = z
  .object({
    slug: z.string().trim().min(1).max(60),
    price: z.number().int().min(0, "Price cannot be negative").max(100000, "Price is too high"),
    durationMinutes: z
      .number()
      .int()
      .min(15, "Minimum duration is 15 minutes")
      .max(180, "Maximum duration is 180 minutes"),
  })
  .strict();

export const pricingUpdateSchema = z
  .object({
    packages: z
      .array(
        priceRowSchema.extend({
          vehicleType: vehicleTypeSchema,
        }).strict(),
      )
      .min(1)
      .max(50),
    addons: z
      .array(
        z
          .object({
            slug: z.string().trim().min(1).max(60),
            price: z.number().int().min(0).max(100000),
            durationMinutes: z.number().int().min(0).max(120),
            active: z.boolean(),
          })
          .strict(),
      )
      .max(50),
  })
  .strict();
export type PricingUpdateInput = z.infer<typeof pricingUpdateSchema>;

export function flattenZodErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
