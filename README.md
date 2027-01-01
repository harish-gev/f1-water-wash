# F1 Car Wash — Doorstep & Express Foam Wash in Velachery

A complete mobile-first booking website for **F1 Car Wash**, a solo-operator doorstep and express foam car & bike wash in Velachery, Chennai. Built with **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS 4**, **TypeScript**, and **Supabase** (Postgres + RLS), with Zod validation throughout.

The visual language is strictly **F1 red `#E10600`, black `#0A0A0A` / `#141414`, and white `#FFFFFF`** — racing-inspired, high-contrast, zero clutter, and no fake statistics, reviews or multi-branch features.

---

## What's inside

| Area | What it does |
| --- | --- |
| **Home** (`/`) | Hero with “Doorstep & Express Foam Wash in Velachery”, **Book a Slot** CTA, live **Next Available Slot** indicator, 3-step How It Works, live-priced wash menu, solo-operator story, service area, final CTA. |
| **Services & Pricing** (`/services`) | Cars (Hatchback / Sedan / SUV) and Two-Wheelers (Bike / Scooter) tabs, live package prices and durations, what's included, optional add-ons, “good to know” prep notes. |
| **Book a Wash** (`/book`) | 3-step flow: **Service** → **Slot** → **Details**. Vehicle + package + add-ons auto-calculate total and duration. Slots come from real database availability; booked slots and a 30-minute travel buffer are blocked automatically. Details: name, phone/WhatsApp, vehicle number, Velachery address, water tap + power socket toggles, UPI or cash after wash. |
| **Confirmation** | Booking reference, locked slot, price breakdown, UPI ID with one-tap **Copy** button, pre-filled **Send Booking on WhatsApp** button, and a link to live tracking. |
| **Track Booking** (`/track`) | Look up by booking ID (e.g. `F1-2026-0001`) or 10-digit mobile number. Shows status (Confirmed / On the Way / Completed / Cancelled) and safe wash details only — never address, phone or vehicle number. |
| **Admin sign-in** (`/admin-login`) | Unlinked from public navigation and `noindex`. Email + password checked against a bcrypt hash; sets an HTTP-only JWT cookie. |
| **Admin dashboard** (`/admin`) | Server-protected. Daily schedule in time order with **Call / WhatsApp / Google Maps** actions and one-tap status updates; block full days or hours; Today / Week / Month earnings summary; editable package pricing and add-on toggles. |
| **APIs** (`/app/api/*`) | Validated public booking, availability, lookup; protected admin mutations; rate limiting; no public access to customer data. |

---

## Tech stack

- **Framework:** Next.js `16.5.3` (App Router, route handlers, `next/image`, self-hosted fonts)
- **UI:** React `19.3.1`, Tailwind CSS `4.3.5`, custom CSS tokens, inline SVG icons, Barlow Condensed / Inter / JetBrains Mono via Fontsource
- **Validation:** Zod `4`
- **Data:** Supabase Postgres (`@supabase/supabase-js`, service-role key used **server-side only**) or a built-in local JSON fallback for instant preview
- **Auth:** `bcryptjs` password hashes + `jose` HS256 JWT in an HTTP-only cookie (`f1_admin_session`, 8-hour expiry, `SameSite=Lax`, `Secure` in production)

---

## Quick start (runs out of the box)

Requires Node.js 20.9+ (Node 22/24 recommended) and npm.

```bash
npm install
cp .env.example .env.local     # optional for local preview
npm run dev
```

Open **http://localhost:3000**.

### Data mode: local fallback vs Supabase

The app picks its data store automatically:

- **Both** `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set → **Supabase**.
- **Neither** set → **local fallback**, persisted to `.data/local-db.json` (gitignored). The default catalog and a local operator account are seeded automatically on first use.
- Only **one** set → configuration error shown clearly so partial setups aren't silently ignored.

> The local JSON fallback is for development and UI preview only. On serverless hosts it writes to the OS temp directory, which is per-instance and ephemeral (bookings can disappear between requests) — **production deployments must use Supabase**.

### Default local operator login

When using the local fallback (or before running `npm run db:seed` with your own env):

- URL: `/admin-login` (not linked anywhere on the public site)
- Email: `admin@f1carwash.in`
- Password: `F1CarWash@2026`

You can override these with `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` **before first boot** (they are only used when no admin exists locally). Change the default password for any real deployment.

If `ADMIN_SESSION_SECRET` is missing or shorter than 32 characters, the app warns and uses a random per-process secret (so local preview works without env setup; sessions reset on restart). **Always set a strong secret in production.**

---

## Environment variables

Copy `.env.example` to `.env.local` and fill in values. Never commit `.env` or `.env.local`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Production | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Public anon key. Not needed by the app's server-side routes, but safe to include. |
| `SUPABASE_SERVICE_ROLE_KEY` | Production | Server-only secret used by API routes and seed script. **Never** prefix with `NEXT_PUBLIC_`. |
| `ADMIN_SESSION_SECRET` | Production | At least 32 random characters for signing admin JWTs. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. |
| `ADMIN_EMAIL` | Seed / local | Operator email (lowercase). Default `admin@f1carwash.in`. |
| `ADMIN_PASSWORD` | Seed / local | Operator password (min 8 chars). Used by `npm run db:seed` and first local boot. |
| `ADMIN_NAME` | Optional | Display name in the dashboard. Default `Velachery Operator`. |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Business | Customer-facing WhatsApp number, digits only, international format (e.g. `919876543210`). |
| `NEXT_PUBLIC_BUSINESS_PHONE` | Business | Phone number for `tel:` links. |
| `NEXT_PUBLIC_UPI_ID` | Business | UPI VPA shown on confirmation and copied by customers. |
| `NEXT_PUBLIC_UPI_NAME` | Business | UPI payee name shown next to the VPA. |
| `NEXT_PUBLIC_SITE_URL` | Deployment | Canonical site URL (e.g. `https://your-domain.vercel.app`), used for metadata. |

Demo defaults in `.env.example` use `919000000000` and `f1carwash@upi` — replace them with the real business numbers and UPI ID before going live.

---

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the contents of [`supabase/schema.sql`](supabase/schema.sql). This creates all tables, constraints, indexes, the `create_booking` RPC, safe public views, RLS policies and grants.
3. In **Project Settings → API**, copy the project URL and the `service_role` key into `.env.local` (or your Vercel environment variables), along with `NEXT_PUBLIC_SUPABASE_URL`.
4. Run the seed script:

   ```bash
   npm run db:seed
   ```

   It upserts the 3 packages, all vehicle price/duration rows, 4 add-ons, and the operator login (bcrypt hashed) using `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Re-running it resets those rows to the seed values.

5. Start or deploy the app. The API routes now read/write Supabase using the service-role key on the server.

### Database schema

- `packages` — slug, name, tagline, description, badge, per-group feature lists, active, sort order.
- `package_prices` — `(package_slug, vehicle_type)` → price + duration minutes.
- `addons` — slug, name, description, price, duration, `applies_to` (`car` / `two_wheeler` / `both`), active, sort order.
- `admin_users` — email (lowercase unique), name, bcrypt `password_hash`.
- `bookings` — immutable snapshot of customer, vehicle, package name/price, add-on JSON snapshot, totals, duration, date/slot, payment method/status, booking status and timestamps. Booking refs are unique (`F1-YYYY-NNNN`).
- `blocked_slots` — full-day blocks or half-hour-aligned time windows, with optional internal reason. A partial unique index prevents two full-day blocks on the same date.
- `booking_counters` — per-year counter for booking references.

### Booking rules (server-authoritative)

- Slots are hourly on the hour, **07:00–18:00 IST**; the last wash plus setup must finish by **20:00 IST**.
- Every booking blocks `[slot start, slot start + wash duration + 30 minutes travel buffer)`.
- Same-day bookings need **60 minutes' notice**. Bookings open **14 days** ahead (today + 13 days).
- Prices and durations are recomputed inside `create_booking` from the database catalog — client totals are never trusted.
- `create_booking` takes a per-date Postgres advisory lock, rechecks blocks and overlapping `confirmed` / `on_the_way` bookings, then atomically increments the yearly reference counter.
- If a slot is taken between selection and confirmation, the API returns `409` and the UI asks the customer to pick another slot.

### Security model (RLS)

- RLS is enabled on **every** table.
- `anon` / `authenticated` can only `SELECT` active `packages`, their `package_prices`, and active `addons`. Public booking creation is **not** a direct table insert — it goes through the validated Next.js API route.
- `admin_users`, `bookings`, `blocked_slots` and `booking_counters` have **no** anon/authenticated policies and all table privileges are revoked for those roles. Customers' phone numbers and addresses are never readable with the anon key.
- Two security-barrier views expose only safe schedule fields for availability UIs:
  - `public_busy_slots` → `booking_date`, `slot_time`, `duration_minutes` for confirmed / on-the-way bookings.
  - `public_blocked_slots` → `blocked_date`, `all_day`, `start_time`, `end_time` (no internal reasons).
- `create_booking` is `SECURITY DEFINER`, has a fixed `search_path`, and `EXECUTE` is revoked from `public`, `anon` and `authenticated`; only `service_role` (used server-side) can call it.
- All `/api/admin/*` mutations require a valid session cookie **and** a same-origin request (CSRF defence) and are guarded in every route handler.

### Availability logic

The app reads only `public_busy_slots` and `public_blocked_slots` (via the server's service-role client) to compute availability. A slot is unavailable when it is in the past, needs more same-day notice, would end after day close, overlaps a block, or overlaps another booking's wash + 30-minute buffer.

---

## Booking & pricing rules

Default packages (editable from **Admin → Pricing**):

| Package | Hatchback | Sedan | SUV | Bike | Scooter |
| --- | --- | --- | --- | --- | --- |
| Express Foam Wash | ₹349 · 45m | ₹399 · 45m | ₹449 · 50m | ₹149 · 30m | ₹149 · 30m |
| Deep Clean Wash | ₹549 · 70m | ₹649 · 75m | ₹749 · 85m | ₹249 · 45m | ₹249 · 45m |
| Showroom Detail | ₹899 · 75m | ₹1099 · 80m | ₹1299 · 90m | ₹399 · 60m | ₹399 · 60m |

Default add-ons:

| Add-on | Applies to | Price | Extra time |
| --- | --- | --- | --- |
| Interior Sanitization | Cars | ₹299 | +20 min |
| Underbody Rinse | Cars | ₹149 | +10 min |
| Waterless Wash | Cars & two-wheelers | ₹99 | +15 min |
| Chain Lube & Polish | Two-wheelers | ₹99 | +10 min |

- Customers pick **UPI** or **Cash**, and pay **after the wash**. No payment gateway or prepayment.
- Confirmation shows the UPI ID with a copy button and opens WhatsApp with a pre-filled booking message.
- Only completed bookings count toward **Today / Week / Month** earnings (grouped by booking date). Marking a booking Completed also sets payment status to paid.
- Tracking returns only first name, status, package/add-ons, vehicle type, date/slot, payment method and total. Phone, full name, address and vehicle number are omitted from the public projection.

---

## Admin dashboard

Visit **`/admin-login`** directly — the route is intentionally not linked anywhere on the public site.

- **Schedule** — pick a date (previous/next, date picker, Today shortcut); bookings are listed in arrival-time order with status counts. Each card has Call (`tel:`), WhatsApp (pre-filled status message) and Google Maps buttons, plus a compact status flow: Confirmed → On the Way → Completed, Cancel (with confirmation), or Reinstate if cancelled.
- **Time Off** — block a full day or a custom time window (30-minute increments from 7:00 AM to 8:00 PM) with an optional internal reason. Existing blocks are grouped by date and can be removed. Blocks stop new bookings; existing bookings are not cancelled automatically.
- **Earnings** — Today, This Week (Mon–Sun) and This Month totals for completed washes, counts and average per completed wash.
- **Pricing** — edit each package's price and duration per vehicle type, edit add-on price/duration, toggle add-ons active/hidden, with unsaved-change tracking, validation and a sticky Save bar. Saving calls the protected pricing API and refreshes the public site instantly.

---

## API overview

Public (rate limited, Zod validated):

| Method | Route | Notes |
| --- | --- | --- |
| `POST` | `/api/bookings` | Creates a booking; server recomputes totals; returns 201 with confirmation or 409 on slot conflict. |
| `GET` | `/api/availability?date=YYYY-MM-DD&duration=45` | Slot availability for a date and wash duration. |
| `GET` | `/api/availability/next?duration=45&from=YYYY-MM-DD` | Next available slot in the booking window. |
| `POST` | `/api/track` | Look up by booking ref or phone; returns sanitized summaries. |

Admin (session cookie + same-origin):

| Method | Route | Notes |
| --- | --- | --- |
| `POST` | `/api/admin/login` | Rate-limited sign-in; sets HTTP-only JWT cookie. |
| `POST` | `/api/admin/logout` | Clears the session cookie. |
| `PATCH` | `/api/admin/bookings/[id]` | Update booking status (`confirmed`, `on_the_way`, `completed`, `cancelled`). |
| `POST` | `/api/admin/blocks` | Create a day or time-window block. |
| `DELETE` | `/api/admin/blocks/[id]` | Remove a block. |
| `PUT` | `/api/admin/pricing` | Upsert package prices/durations and add-on settings. |

Errors use a consistent shape: `{ "error": { "code": "...", "message": "...", "fields"?: { ... } } }`.

---

## Project structure

```text
app/
  layout.tsx, globals.css          Root HTML, fonts, metadata, design tokens
  (site)/                          Public site (shared header/footer layout)
    page.tsx                       Homepage
    services/page.tsx              Services & pricing
    book/page.tsx                  Booking flow entry (Suspense-wrapped)
    track/page.tsx                 Booking lookup
  admin-login/page.tsx             Unlinked operator sign-in
  admin/                           Auth-guarded dashboard (layout + page + loading/error)
  api/                             Route handlers (public + admin)
components/
  site/                            Header, Footer, Logo, NextAvailable
  services/ServicePricing.tsx      Interactive pricing board
  booking/                         BookingFlow, BookingSummaryCard, ConfirmationView
  track/TrackForm.tsx              Lookup + status timeline
  admin/                           Dashboard shell, Schedule, Time Off, Earnings, Pricing
  ui/Icons.tsx                     Inline SVG icon set
lib/
  types.ts, constants.ts, dates.ts, availability.ts, pricing.ts, catalog.ts
  validation*.ts, whatsapp.ts, config.ts, rate-limit.ts, http.ts
  auth/                            JWT session helpers + admin route guard
  store/                           DataStore interface, LocalStore, SupabaseStore
app/api/...                        Validated JSON APIs
supabase/schema.sql                Tables, RLS, views, create_booking RPC
scripts/seed-supabase.mjs          Catalog + admin seed script
public/images/                     Unbranded wash and detailing photography
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run build` | Production build. |
| `npm run start` | Serve the production build. |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`). |
| `npm run db:seed` | Seed Supabase catalog + operator account (requires Supabase env vars). |

---

## Deploying to Vercel

1. Push the repository to GitHub.
2. In Vercel, **Add New → Project** and import the repo (framework preset: Next.js; no custom build command needed).
3. Add environment variables for **Production** (and Preview if desired):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_SESSION_SECRET` (32+ random chars)
   - `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_BUSINESS_PHONE`, `NEXT_PUBLIC_UPI_ID`, `NEXT_PUBLIC_UPI_NAME`
   - `NEXT_PUBLIC_SITE_URL` (your Vercel URL or custom domain)
4. Complete the Supabase steps above (run `supabase/schema.sql`, then `npm run db:seed` locally or with env vars set in your shell).
5. Deploy. Without Supabase env vars, Vercel would use the non-durable local JSON fallback, so always configure Supabase for production.

The project builds with `next build`; no `vercel.json` or custom server is required.

---

## Security notes

- The Supabase **service-role key** is read only in server modules (`lib/store/supabase.ts`, route handlers, server components) and is never sent to the browser.
- Admin cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production. Admin API mutations verify both the JWT and same-origin `Origin` header.
- Admin login is rate limited (per IP and per IP+account) in memory. Booking and tracking endpoints are also rate limited in memory; for multi-instance serverless deployments consider adding a shared limiter (e.g. Upstash) if abuse becomes a concern.
- All public inputs are validated with Zod on the server; database constraints and the `create_booking` RPC validate again. Customer-facing text is rendered by React (escaped by default).
- Never commit `.env`, `.env.local`, service keys, or `.data/local-db.json`. Use a unique `ADMIN_SESSION_SECRET` and a strong `ADMIN_PASSWORD`.
- To rotate the admin password in Supabase, update `ADMIN_PASSWORD` and re-run `npm run db:seed` (this re-hashes and upserts the operator account, and also resets catalog rows to seed defaults).
