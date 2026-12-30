# F1 Car Wash — Velachery

Mobile-first booking app for a one-operator doorstep car and bike wash in Velachery, Chennai.
Next.js (App Router) + Tailwind CSS + Supabase (PostgreSQL + row-level security).

## Pages

| Path | Who | What it does |
| :--- | :--- | :--- |
| `/` | Customers | Hero, live "Next Available Slot", 3-step "How It Works", packages, service area |
| `/services` | Customers | Cars (Hatchback / Sedan / SUV) and Two-Wheelers (Bike / Scooter) price board and add-ons |
| `/book` | Customers | 3-step booking: service + add-ons, live date/time slots, details and payment, then confirmation with UPI copy button and WhatsApp share |
| `/track` | Customers | Booking lookup by booking ID or mobile number (Confirmed / On the Way / Completed) |
| `/admin-login` | Operator only | Hidden sign-in page (not linked in the public nav or footer) |
| `/admin` | Operator only | Daily schedule with Call / WhatsApp / Maps, status updater, block days or hours, earnings summary, editable prices |

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in values (see below)
npm run dev                  # http://localhost:3000
```

If `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are both blank, the app
uses a local JSON file (`.data/local-db.json`) so you can preview every screen. In that
mode the first admin sign-in uses `ADMIN_EMAIL` and `ADMIN_PASSWORD` (defaults:
`admin@f1carwash.in` / `F1CarWash@2026`). Set a real secret and password in production.

## Supabase setup

1. Create a project at supabase.com.
2. Open **SQL Editor** and run the full contents of [`supabase/schema.sql`](supabase/schema.sql).
   It creates the tables, indexes, RLS policies, the `create_booking` RPC and the default
   price board. It is safe to run again.
3. Fill `.env.local` from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Project Settings → API.
   - `SUPABASE_SERVICE_ROLE_KEY` — Project Settings → API (server only, never prefix with `NEXT_PUBLIC_`).
   - `ADMIN_SESSION_SECRET` — at least 32 random characters.
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` — the operator account.
   - `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_BUSINESS_PHONE`, `NEXT_PUBLIC_UPI_ID`, `NEXT_PUBLIC_UPI_NAME`, `NEXT_PUBLIC_SITE_URL`.
4. Create the admin account: `npm run db:seed`.
5. Open `/admin-login` and sign in.

## Security

- Admin sign-in uses a bcrypt-hashed password and an HTTP-only, signed JWT session cookie.
- Every `/api/admin/*` route checks the session and the request origin.
- RLS is enabled on every table. Public (anon) access can read the price board, blocked
  days and a non-sensitive `public_slot_availability` view (booking date, time and
duration only), and can insert a new booking. Public users can never read other
  customers' phone numbers, addresses or vehicle numbers.
- All input is validated with Zod on the server; the booking price is recalculated on the
  server (and inside the `create_booking` RPC) so prices cannot be tampered with.
- Slots already booked, the 30-minute travel buffer and blocked days/hours are enforced
  in the availability API and again in the RPC.

---

# Legacy reference — F1 Water Wash (FastAPI + Firebase variant, v1.4)

Responsive doorstep car & bike water washing website built strictly in a **red, white, and black** motorsport-inspired palette, with **100% original placeholder branding and unbranded photography** (zero third-party company logos, trademarks, or decals), now powered by a **Python FastAPI + PostgreSQL (SQLAlchemy 2.0 + Alembic)** backend.

Responsive doorstep car & bike water washing website built strictly in a **red, white, and black** motorsport-inspired palette, with **100% original placeholder branding and unbranded photography** (zero third-party company logos, trademarks, or decals), now powered by a **Python FastAPI + PostgreSQL (SQLAlchemy 2.0 + Alembic)** backend.

## Architecture Overview

- **Frontend (`c:\f1\`)**: Zero-dependency semantic HTML5, modular CSS design tokens, and native ES Modules talking to `/api/v1` via [js/api.js](js/api.js).
- **Backend (`c:\f1\backend\`)**: FastAPI REST API, Pydantic v2 validation, Argon2id hashed admin auth with opaque SHA-256 session tokens, CORS, per-IP sliding-window rate limiting, and standardized `{ error: { code, message, details } }` JSON responses.
- **Database (`PostgreSQL 16` + SQLite local fallback)**: 12 normalized tables with foreign keys, check constraints, unique constraints, indexes, immutable booking price snapshots, and soft-delete service archiving. Raw SQL DDL in `backend/migrations/001_initial_schema.sql` plus Alembic migration `backend/alembic/versions/001_initial_schema.py`.

---

## Quick Start (Local Development — Zero Docker Required)

The backend serves **both** the REST API (`/api/v1/*`) and the frontend static files on `http://127.0.0.1:8000` using a local SQLite database by default when `DATABASE_URL` is unset:

```powershell
cd c:\f1\backend
# 1. Seed initial admin user, services, FAQs, gallery, and demo bookings
c:\f1\backend\.venv\Scripts\python.exe -m app.seed

# 2. Run the FastAPI server (serves frontend + API on http://127.0.0.1:8000)
c:\f1\backend\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000`:
- **Demo Guest Tracking:** Reference **`F1W-2026-101`**, Mobile **`9876543210`**
- **Admin Dashboard Login (dev seed):** Email **`admin@f1waterwash.local`**, Password **`ChangeMe!2026`**
- **Interactive API Docs (Swagger):** `http://127.0.0.1:8000/docs`

---

## Production Database Setup (PostgreSQL + Docker Compose)

```powershell
cd c:\f1
# 1. Copy environment template and update passwords
Copy-Item .env.example .env

# 2. Start PostgreSQL 16 (automatically runs backend/migrations/001_initial_schema.sql)
docker compose up -d

# 3. Run Alembic migrations (idempotent)
cd c:\f1\backend
c:\f1\backend\.venv\Scripts\alembic.exe upgrade head

# 4. Seed initial data
c:\f1\backend\.venv\Scripts\python.exe -m app.seed

# 5. Start API server
c:\f1\backend\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
```

---

## Firebase Deployment (Firestore + Auth + Hosting + Storage)

The backend supports two interchangeable persistence/auth modes selected by `DATA_BACKEND` and `AUTH_BACKEND`:

| Mode | Database | Admin Login | Images |
| :--- | :--- | :--- | :--- |
| `sql` (default locally) | PostgreSQL / SQLite + SQLAlchemy | Argon2id password + opaque SHA-256 session token | `assets/images/` |
| `firestore` + `firebase` | Cloud Firestore (`backend/app/firestore_orm.py`) | Firebase Auth ID token → HttpOnly Firebase session cookie | Firebase Storage |

**1. Create a Firebase project** with Firestore Database, Authentication (Email/Password provider enabled), Storage, and a Web App (to obtain `FIREBASE_API_KEY`).

**2. Configure environment variables** on Cloud Run (and locally in `.env`):

```text
ENVIRONMENT=production
DATA_BACKEND=firestore
AUTH_BACKEND=firebase
FIREBASE_PROJECT_ID=<your-firebase-project-id>
FIREBASE_STORAGE_BUCKET=<your-project-id>.appspot.com
FIREBASE_API_KEY=<web-app-api-key>
FIREBASE_AUTH_DOMAIN=<your-project-id>.firebaseapp.com
FIREBASE_SERVICE_ACCOUNT_JSON=<service-account-json-one-line>
ADMIN_PATH=/ops-f1ww-9k4m
SEED_ADMIN_EMAIL=admin@f1waterwash.local
SEED_ADMIN_PASSWORD=<strong-unique-password>
SESSION_SECRET=<32+-random-bytes>
COOKIE_SECURE=true
CORS_ORIGINS=https://<your-project-id>.web.app
```

On Cloud Run you can omit `FIREBASE_SERVICE_ACCOUNT_JSON` and grant the service account **Firebase Admin SDK Administrator Service Agent** + **Cloud Datastore User** + **Storage Admin** roles (ADC is automatic). When deploying from Vercel, set `FIREBASE_SERVICE_ACCOUNT_JSON` as a Vercel env var instead.

**3. Deploy the API to Cloud Run** (from the repo root):

```powershell
gcloud run deploy f1-water-wash-api `
  --source . `
  --region us-central1 `
  --allow-unauthenticated `
  --set-env-vars DATA_BACKEND=firestore,AUTH_BACKEND=firebase,FIREBASE_PROJECT_ID=<id>,FIREBASE_STORAGE_BUCKET=<bucket>,FIREBASE_API_KEY=<key>,ADMIN_PATH=/ops-f1ww-9k4m,SEED_ADMIN_EMAIL=admin@f1waterwash.local,SEED_ADMIN_PASSWORD=<password>,COOKIE_SECURE=true
```

The first request seeds Firestore with settings, services, FAQs, gallery, demo bookings, the admin user record, and the Firebase Auth admin account (with the `admin: true` custom claim). Bundled images in `assets/images/` are uploaded to `images/` in Firebase Storage on seed and referenced by the seeded services/gallery.

**4. Deploy Firebase Hosting, rules, and Storage rules:**

```powershell
npm install -g firebase-tools
firebase login
firebase use --add            # select your Firebase project
firebase deploy --only firestore:rules,storage,hosting
```

`firebase.json` serves the static frontend (`index.html`, `css/`, `js/`, `assets/`) from Hosting and rewrites all other paths (including `/api/**` and the hidden `<ADMIN_PATH>`) to the `f1-water-wash-api` Cloud Run service. Firestore rules deny all direct client reads/writes (all data access is server-side via the Admin SDK); Storage rules allow public reads of `images/**` and `uploads/**` only.

**5. Uploading new images:** authenticated admins can call `POST /api/v1/admin/images` with multipart form field `file` (JPEG/PNG/WebP/GIF, ≤5 MB) to upload to Firebase Storage and receive a public URL for service/gallery records.

---

## Running Integration Tests

```powershell
cd c:\f1
c:\f1\backend\.venv\Scripts\pytest.exe -v backend\tests\test_api.py
```

---

## End-to-End Frontend ↔ Backend Checklist

- [ ] `GET /api/v1/health` returns `{"status": "ok", "database": "connected"}`.
- [ ] **Services** section loads active services & live admin-set prices from `GET /api/v1/services` (Car / Bike filters work).
- [ ] **Gallery** section loads unbranded showcase items from `GET /api/v1/gallery` and slider drags smoothly.
- [ ] **FAQ** accordion loads items from `GET /api/v1/faqs`.
- [ ] **Book Wash** Step 4 fetches live availability from `GET /api/v1/slots?date=YYYY-MM-DD`; blocked/booked slots are disabled.
- [ ] **Book Wash** Step 5 submits to `POST /api/v1/bookings`, verifies water acknowledgement, recalculates total server-side, returns generated `F1W-YYYY-NNN` reference.
- [ ] **Track Booking** verifies **Reference + Mobile** via `POST /api/v1/bookings/lookup` and submits cancellation/reschedule requests.
- [ ] **Admin Preview** enforces Argon2id or Firebase Auth login (`POST /api/v1/admin/login`), manages bookings/comms/payments, edits/creates/archives services live without mutating old booking snapshots, blocks/unblocks slots, shows audit logs, and exports full JSON backup.

## Where to Swap Final Brand Assets & Secrets

| Item | File to Edit |
| :--- | :--- |
| **DB URL, CORS, Rate Limits & Seed Admin Password** | `.env` (copied from `.env.example`) |
| **Brand logo mark (SVG)** | `js/icons.js` → `brandMarkSvg()` |
| **Business name, phone, WhatsApp, email, service area** | `js/data.js` → `BRAND_CONFIG` + `backend/app/seed.py` |
| **Color palette / design tokens** | `css/tokens.css` → `:root` variables |
| **Production photography** | Replace files inside `assets/images/` (auto-uploaded to Firebase Storage on seed), or upload via `POST /api/v1/admin/images` |

## Third-Party Brand Removal Policy

All third-party motorsport logos, wordmarks, sponsor decals, and trademarks from reference imagery are completely excluded across the frontend, backend seed data, SQL schema, photography, and updated v1.4 PDF documentation.
