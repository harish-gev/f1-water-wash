#!/usr/bin/env node
/**
 * Seeds the Supabase catalog (packages, prices, add-ons) and the operator
 * admin account. Requires `supabase/schema.sql` to have been applied first.
 *
 * Usage: npm run db:seed
 * Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL,
 * ADMIN_PASSWORD and ADMIN_NAME (from .env.local / .env or the shell).
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const contents = fs.readFileSync(filePath, "utf8");
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const key = match[1];
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

const root = process.cwd();
loadEnvFile(path.join(root, ".env.local"));
loadEnvFile(path.join(root, ".env"));

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error(
    "Missing Supabase credentials. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local (or your shell) and run `npm run db:seed` again.",
  );
  process.exit(1);
}

const adminEmail = (process.env.ADMIN_EMAIL || "admin@f1carwash.in").trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || "F1CarWash@2026";
const adminName = (process.env.ADMIN_NAME || "Velachery Operator").trim();

if (adminPassword.length < 8) {
  console.error("ADMIN_PASSWORD must be at least 8 characters.");
  process.exit(1);
}

// Keep in sync with lib/catalog.ts (supabase/schema.sql is the source of truth once seeded).
const packages = [
  {
    slug: "express-foam",
    name: "Express Foam Wash",
    tagline: "Fast, foamy, flawless.",
    description:
      "A quick exterior reset for dusty daily drivers. Snow-foam pre-soak, gentle contact wash and a streak-free dry — without blocking your whole day.",
    badge: "Most booked",
    features_car: [
      "pH-neutral snow-foam pre-soak",
      "Pressure rinse + two-bucket hand wash",
      "Wheels, tyres and arches cleaned",
      "Streak-free microfiber dry",
    ],
    features_bike: [
      "pH-neutral snow-foam pre-soak",
      "Pressure rinse + gentle hand wash",
      "Tank, fairing, wheels and engine fins cleaned",
      "Chain wiped and microfiber dry",
    ],
    active: true,
    sort_order: 1,
    prices: {
      hatchback: { price: 349, durationMinutes: 45 },
      sedan: { price: 399, durationMinutes: 45 },
      suv: { price: 449, durationMinutes: 50 },
      bike: { price: 149, durationMinutes: 30 },
      scooter: { price: 149, durationMinutes: 30 },
    },
  },
  {
    slug: "deep-clean",
    name: "Deep Clean Wash",
    tagline: "The full inside-out clean.",
    description:
      "Our sweet-spot wash. The exterior foam wash plus wheel, cabin and trim care for a car or bike that feels properly fresh again.",
    badge: "Best value",
    features_car: [
      "Everything in Express Foam Wash",
      "Wheel arch degrease + tyre dressing",
      "Cabin vacuum and dashboard wipe-down",
      "Door jambs, mats and fuel cap cleaned",
    ],
    features_bike: [
      "Everything in Express Foam Wash",
      "Chain degrease + chain lube",
      "Seat, console and footpeg detailing",
      "Tyre dressing and microfiber finish",
    ],
    active: true,
    sort_order: 2,
    prices: {
      hatchback: { price: 549, durationMinutes: 70 },
      sedan: { price: 649, durationMinutes: 75 },
      suv: { price: 749, durationMinutes: 85 },
      bike: { price: 249, durationMinutes: 45 },
      scooter: { price: 249, durationMinutes: 45 },
    },
  },
  {
    slug: "showroom-detail",
    name: "Showroom Detail",
    tagline: "Detail-day shine, at your door.",
    description:
      "A slow, thorough top-to-bottom detail with wax protection. Built for festival-ready finishes, road-trip returns and resale days.",
    badge: null,
    features_car: [
      "Everything in Deep Clean Wash",
      "Interior sanitisation and seat shampoo",
      "High-pressure underbody rinse",
      "Hand wax + trim and tyre dressing",
    ],
    features_bike: [
      "Everything in Deep Clean Wash",
      "Engine bay degrease and detail",
      "Underbody and swingarm rinse",
      "Hand wax + metal polish",
    ],
    active: true,
    sort_order: 3,
    prices: {
      hatchback: { price: 899, durationMinutes: 75 },
      sedan: { price: 1099, durationMinutes: 80 },
      suv: { price: 1299, durationMinutes: 90 },
      bike: { price: 399, durationMinutes: 60 },
      scooter: { price: 399, durationMinutes: 60 },
    },
  },
];

const addons = [
  {
    slug: "interior-sanitize",
    name: "Interior Sanitization",
    description:
      "Antibacterial wipe-down of the dashboard, console, door pads and seats. Cars only.",
    price: 299,
    duration_minutes: 20,
    applies_to: "car",
    active: true,
    sort_order: 1,
  },
  {
    slug: "underbody-rinse",
    name: "Underbody Rinse",
    description:
      "High-pressure flush of wheel arches and underbody to clear mud and road grime. Cars only.",
    price: 149,
    duration_minutes: 10,
    applies_to: "car",
    active: true,
    sort_order: 2,
  },
  {
    slug: "waterless-wash",
    name: "Waterless Wash",
    description:
      "Rinseless polymer wash with plush microfibers — the smart pick when there is no water tap at your parking spot.",
    price: 99,
    duration_minutes: 15,
    applies_to: "both",
    active: true,
    sort_order: 3,
  },
  {
    slug: "chain-lube",
    name: "Chain Lube & Polish",
    description:
      "Degrease, lubricate and wipe-down of the chain and sprockets for a quieter, smoother ride. Two-wheelers only.",
    price: 99,
    duration_minutes: 10,
    applies_to: "two_wheeler",
    active: true,
    sort_order: 4,
  },
];

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

function fail(step, error) {
  console.error(`\n✗ Seed failed at ${step}: ${error?.message || error}`);
  if (error?.hint) console.error(`  Hint: ${error.hint}`);
  process.exit(1);
}

async function main() {
  console.log("Seeding F1 Car Wash → Supabase\n");

  const packageRows = packages.map(({ prices: _prices, ...row }) => row);
  const priceRows = packages.flatMap((pkg) =>
    Object.entries(pkg.prices).map(([vehicleType, info]) => ({
      package_slug: pkg.slug,
      vehicle_type: vehicleType,
      price: info.price,
      duration_minutes: info.durationMinutes,
    })),
  );

  const packagesRes = await supabase
    .from("packages")
    .upsert(packageRows, { onConflict: "slug" });
  if (packagesRes.error) fail("packages", packagesRes.error);
  console.log(`✓ Packages upserted (${packageRows.length})`);

  const pricesRes = await supabase
    .from("package_prices")
    .upsert(priceRows, { onConflict: "package_slug,vehicle_type" });
  if (pricesRes.error) fail("package_prices", pricesRes.error);
  console.log(`✓ Prices upserted (${priceRows.length} vehicle combos)`);

  const addonsRes = await supabase.from("addons").upsert(addons, { onConflict: "slug" });
  if (addonsRes.error) fail("addons", addonsRes.error);
  console.log(`✓ Add-ons upserted (${addons.length})`);

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const adminRes = await supabase.from("admin_users").upsert(
    {
      email: adminEmail,
      name: adminName,
      password_hash: passwordHash,
    },
    { onConflict: "email" },
  );
  if (adminRes.error) fail("admin_users", adminRes.error);
  console.log(`✓ Admin account ready (${adminEmail})`);

  console.log("\nDone. Sign in at /admin-login with:");
  console.log(`  Email:    ${adminEmail}`);
  console.log(`  Password: ${adminPassword === "F1CarWash@2026" ? "(default — change ADMIN_PASSWORD before going live)" : "(from ADMIN_PASSWORD)"}`);
  if (adminPassword === "F1CarWash@2026") {
    console.log(
      "\n⚠ Using the default admin password. Set a strong ADMIN_PASSWORD, re-run `npm run db:seed`, and add ADMIN_SESSION_SECRET to your deployment environment.",
    );
  }
}

main().catch((error) => {
  console.error("\nUnexpected seed error:", error);
  process.exit(1);
});
