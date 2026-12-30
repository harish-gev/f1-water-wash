// Creates the first admin account in Supabase from ADMIN_EMAIL / ADMIN_PASSWORD.
// Run after applying supabase/schema.sql:  npm run db:seed
//
// Reads .env.local (if present) plus the current process environment.
import { readFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

async function loadEnv() {
  try {
    const raw = await readFile(path.join(process.cwd(), ".env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const [, key, rawValue] = match;
      if (process.env[key] !== undefined) continue;
      process.env[key] = rawValue.replace(/^["']|["']$/g, "");
    }
  } catch {
    // .env.local is optional when variables come from the shell.
  }
}

async function main() {
  await loadEnv();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set them in .env.local first.",
    );
    process.exit(1);
  }

  const email = (process.env.ADMIN_EMAIL || "admin@f1carwash.in").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const name = (process.env.ADMIN_NAME || "Velachery Operator").trim();
  if (password.length < 8) {
    console.error("Set ADMIN_PASSWORD (at least 8 characters) in .env.local first.");
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const passwordHash = await bcrypt.hash(password, 12);
  const { error } = await supabase
    .from("admin_users")
    .upsert({ email, name, password_hash: passwordHash }, { onConflict: "email" });
  if (error) {
    console.error("Could not save the admin account:", error.message);
    process.exit(1);
  }

  const [{ count: packages }, { count: addons }] = await Promise.all([
    supabase.from("packages").select("slug", { count: "exact", head: true }),
    supabase.from("addons").select("slug", { count: "exact", head: true }),
  ]);

  console.log(`Admin account ready: ${email}`);
  console.log(`Catalog: ${packages ?? 0} packages, ${addons ?? 0} add-ons.`);
  if (!packages) {
    console.warn(
      "No packages found. Run supabase/schema.sql in the Supabase SQL Editor to load the default price board.",
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
