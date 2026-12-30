-- ============================================================================
-- F1 Car Wash — Supabase schema, RLS policies, booking RPC and default catalog
-- Run this once in the Supabase dashboard → SQL Editor (or `supabase db push`).
-- Safe to run again: every statement is idempotent.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ── Catalog ─────────────────────────────────────────────────────────────────
create table if not exists public.packages (
  slug          text primary key,
  name          text not null,
  tagline       text not null default '',
  description   text not null default '',
  badge         text,
  features_car  text[] not null default '{}',
  features_bike text[] not null default '{}',
  active        boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.package_prices (
  package_slug     text not null references public.packages(slug) on delete cascade,
  vehicle_type     text not null check (vehicle_type in ('hatchback', 'sedan', 'suv', 'bike', 'scooter')),
  price            integer not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes between 15 and 180),
  primary key (package_slug, vehicle_type)
);

create table if not exists public.addons (
  slug             text primary key,
  name             text not null,
  description      text not null default '',
  price            integer not null check (price >= 0),
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  applies_to       text not null default 'both' check (applies_to in ('car', 'two_wheeler', 'both')),
  active           boolean not null default true,
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ── Admin account (hashed password, used by the server-side login route) ────
create table if not exists public.admin_users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  name          text not null default 'Operator',
  password_hash text not null,
  created_at    timestamptz not null default now()
);

-- ── Bookings ────────────────────────────────────────────────────────────────
create table if not exists public.bookings (
  id               uuid primary key default gen_random_uuid(),
  booking_ref      text not null unique,
  customer_name    text not null,
  phone            text not null,
  vehicle_type     text not null check (vehicle_type in ('hatchback', 'sedan', 'suv', 'bike', 'scooter')),
  vehicle_number   text not null,
  address          text not null,
  has_water_tap    boolean not null default false,
  has_power_socket boolean not null default false,
  package_slug     text not null,
  package_name     text not null,
  package_price    integer not null check (package_price >= 0),
  addons           jsonb not null default '[]'::jsonb,
  addon_slugs      text[] not null default '{}',
  addon_total      integer not null default 0 check (addon_total >= 0),
  total_amount     integer not null check (total_amount >= 0),
  duration_minutes integer not null check (duration_minutes > 0),
  booking_date     date not null,
  slot_time        time not null,
  payment_method   text not null check (payment_method in ('upi', 'cash')),
  payment_status   text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  status           text not null default 'confirmed' check (status in ('confirmed', 'on_the_way', 'completed', 'cancelled')),
  notes            text,
  admin_note       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idx_bookings_date_slot on public.bookings (booking_date, slot_time);
create index if not exists idx_bookings_phone on public.bookings (phone);
create index if not exists idx_bookings_status on public.bookings (status);

-- Per-year reference counter (F1-2026-0001, F1-2026-0002, …)
create table if not exists public.booking_counters (
  year        integer primary key,
  last_number integer not null default 0
);

-- ── Blocked days / hours (rain, personal off-hours) ─────────────────────────
create table if not exists public.blocked_slots (
  id           uuid primary key default gen_random_uuid(),
  blocked_date date not null,
  all_day      boolean not null default false,
  start_time   time,
  end_time     time,
  reason       text,
  created_at   timestamptz not null default now(),
  constraint blocked_slots_time_check check (
    all_day or (start_time is not null and end_time is not null and end_time > start_time)
  )
);

create unique index if not exists uq_blocked_slots_full_day
  on public.blocked_slots (blocked_date) where all_day = true;
create index if not exists idx_blocked_slots_date on public.blocked_slots (blocked_date);

-- ── updated_at trigger ──────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_packages_updated_at on public.packages;
create trigger trg_packages_updated_at
  before update on public.packages
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_addons_updated_at on public.addons;
create trigger trg_addons_updated_at
  before update on public.addons
  for each row execute function public.touch_updated_at();

-- ============================================================================
-- create_booking RPC
-- Recomputes price + duration from the live price board, enforces the booking
-- window, blocks taken slots and 30-minute travel buffers, and returns the
-- confirmation payload as JSON. Called by the Next.js server (service role).
-- ============================================================================
create or replace function public.create_booking(
  p_booking_date      date,
  p_slot_time         time,
  p_customer_name     text,
  p_phone             text,
  p_vehicle_type      text,
  p_vehicle_number    text,
  p_address           text,
  p_has_water_tap     boolean,
  p_has_power_socket  boolean,
  p_payment_method    text,
  p_package_slug      text,
  p_addon_slugs       text[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now_ist       timestamp := (now() at time zone 'Asia/Kolkata');
  v_today         date := v_now_ist::date;
  v_minutes       integer := extract(hour from v_now_ist)::int * 60 + extract(minute from v_now_ist)::int;
  v_year          integer := extract(year from v_now_ist)::int;
  v_group         text;
  v_price_row     record;
  v_slot_start    integer;
  v_slot_end      integer;
  v_ref           text;
  v_num           integer;
  v_addons        jsonb;
  v_addon_slugs   text[];
  v_addon_total   integer;
  v_addon_minutes integer;
  v_duration      integer;
  v_count         integer;
  v_record        public.bookings;
begin
  -- Vehicle group ------------------------------------------------------------
  if p_vehicle_type in ('bike', 'scooter') then
    v_group := 'two_wheeler';
  elsif p_vehicle_type in ('hatchback', 'sedan', 'suv') then
    v_group := 'car';
  else
    raise exception 'INVALID_VEHICLE';
  end if;

  if coalesce(p_payment_method, '') not in ('upi', 'cash') then
    raise exception 'INVALID_PAYMENT_METHOD';
  end if;

  -- Booking window: today + next 13 days (Asia/Kolkata) ----------------------
  if p_booking_date is null or p_booking_date < v_today or p_booking_date > v_today + 13 then
    raise exception 'INVALID_DATE';
  end if;

  -- Slot grid: on the hour, 7:00 AM – 6:00 PM ---------------------------------
  if p_slot_time is null
     or extract(second from p_slot_time) <> 0
     or extract(minute from p_slot_time) <> 0
     or extract(hour from p_slot_time) < 7
     or extract(hour from p_slot_time) > 18 then
    raise exception 'INVALID_SLOT';
  end if;
  v_slot_start := extract(hour from p_slot_time)::int * 60 + extract(minute from p_slot_time)::int;

  -- Price + duration from the live price board ------------------------------
  select pp.price, pp.duration_minutes
    into v_price_row
    from public.package_prices pp
    join public.packages p on p.slug = pp.package_slug
   where pp.package_slug = p_package_slug
     and pp.vehicle_type = p_vehicle_type
     and p.active;
  if not found then
    raise exception 'INVALID_PACKAGE';
  end if;

  -- Add-ons: every requested slug must be active and fit this vehicle group --
  select coalesce(array_agg(distinct s), '{}')
    into v_addon_slugs
    from unnest(coalesce(p_addon_slugs, '{}')) as s
   where s is not null;
  if coalesce(array_length(v_addon_slugs, 1), 0) > 0 then
    select count(*)
      into v_count
      from public.addons a
     where a.slug = any(v_addon_slugs)
       and a.active
       and a.applies_to in ('both', v_group);
    if v_count <> array_length(v_addon_slugs, 1) then
      raise exception 'INVALID_ADDON';
    end if;
  end if;

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'slug', a.slug,
               'name', a.name,
               'price', a.price,
               'durationMinutes', a.duration_minutes
             )
             order by a.sort_order, a.slug
           ),
           '[]'::jsonb
         ),
         coalesce(sum(a.price), 0)::int,
         coalesce(sum(a.duration_minutes), 0)::int
    into v_addons, v_addon_total, v_addon_minutes
    from public.addons a
   where a.slug = any(v_addon_slugs);

  v_duration := v_price_row.duration_minutes + v_addon_minutes;
  v_slot_end := v_slot_start + v_duration + 30; -- wash + 30-minute travel buffer

  if v_slot_end > 20 * 60 then
    raise exception 'INVALID_SLOT';
  end if;
  if p_booking_date = v_today and v_slot_start < v_minutes + 60 then
    raise exception 'INVALID_SLOT';
  end if;

  -- Serialise bookings for this date so two customers cannot grab one slot ---
  perform pg_advisory_xact_lock(hashtext('f1-booking:' || p_booking_date::text));

  select count(*)
    into v_count
    from public.blocked_slots b
   where b.blocked_date = p_booking_date
     and (
       b.all_day
       or (
         b.start_time < make_time(v_slot_end / 60, v_slot_end % 60, 0)
         and make_time(v_slot_start / 60, v_slot_start % 60, 0) < b.end_time
       )
     );
  if v_count > 0 then
    raise exception 'SLOT_BLOCKED';
  end if;

  select count(*)
    into v_count
    from public.bookings b
   where b.booking_date = p_booking_date
     and b.status in ('confirmed', 'on_the_way')
     and b.slot_time < make_time(v_slot_end / 60, v_slot_end % 60, 0)
     and make_time(v_slot_start / 60, v_slot_start % 60, 0)
         < b.slot_time + (b.duration_minutes + 30) * interval '1 minute';
  if v_count > 0 then
    raise exception 'SLOT_TAKEN';
  end if;

  -- Reference number F1-YYYY-NNNN -------------------------------------------
  insert into public.booking_counters (year, last_number)
  values (v_year, 1)
  on conflict (year) do update set last_number = public.booking_counters.last_number + 1
  returning last_number into v_num;
  v_ref := 'F1-' || v_year::text || '-' || lpad(v_num::text, 4, '0');

  insert into public.bookings (
    booking_ref, customer_name, phone, vehicle_type, vehicle_number, address,
    has_water_tap, has_power_socket, package_slug, package_name, package_price,
    addons, addon_slugs, addon_total, total_amount, duration_minutes,
    booking_date, slot_time, payment_method, payment_status, status
  )
  select
    v_ref,
    p_customer_name,
    p_phone,
    p_vehicle_type,
    p_vehicle_number,
    p_address,
    coalesce(p_has_water_tap, false),
    coalesce(p_has_power_socket, false),
    p_package_slug,
    p.name,
    v_price_row.price,
    v_addons,
    v_addon_slugs,
    v_addon_total,
    v_price_row.price + v_addon_total,
    v_duration,
    p_booking_date,
    p_slot_time,
    p_payment_method,
    'unpaid',
    'confirmed'
  from public.packages p
  where p.slug = p_package_slug
  returning * into v_record;

  return jsonb_build_object(
    'bookingRef', v_record.booking_ref,
    'status', v_record.status,
    'packageSlug', v_record.package_slug,
    'packageName', v_record.package_name,
    'packagePrice', v_record.package_price,
    'vehicleType', v_record.vehicle_type,
    'addons', v_record.addons,
    'addonTotal', v_record.addon_total,
    'total', v_record.total_amount,
    'durationMinutes', v_record.duration_minutes,
    'bookingDate', v_record.booking_date,
    'slotTime', to_char(v_record.slot_time, 'HH24:MI'),
    'paymentMethod', v_record.payment_method,
    'createdAt', v_record.created_at
  );
end;
$$;

-- ============================================================================
-- Row Level Security
-- All application traffic goes through Next.js API routes using the service
-- role key, which bypasses RLS. These policies protect direct anon access:
--   • anon may read the price board and blocked days
--   • anon may read booked-slot times (no customer data) through a view
--   • anon may insert a new booking, but can never read, update or delete one
--   • admin_users, counters and the RPC stay private to the service role
-- ============================================================================
alter table public.packages        enable row level security;
alter table public.package_prices  enable row level security;
alter table public.addons          enable row level security;
alter table public.bookings        enable row level security;
alter table public.blocked_slots   enable row level security;
alter table public.admin_users     enable row level security;
alter table public.booking_counters enable row level security;

-- Start from a clean slate for public roles.
revoke all on public.packages, public.package_prices, public.addons, public.bookings,
  public.blocked_slots, public.admin_users, public.booking_counters from anon, authenticated;

grant select on public.packages, public.package_prices, public.addons to anon, authenticated;

drop policy if exists "public reads active packages" on public.packages;
create policy "public reads active packages" on public.packages
  for select to anon, authenticated using (active = true);

drop policy if exists "public reads package prices" on public.package_prices;
create policy "public reads package prices" on public.package_prices
  for select to anon, authenticated using (true);

drop policy if exists "public reads active addons" on public.addons;
create policy "public reads active addons" on public.addons
  for select to anon, authenticated using (active = true);

-- Blocked dates only (non-sensitive). Booked times are exposed via the view below.
drop policy if exists "public reads blocked slots" on public.blocked_slots;
create policy "public reads blocked slots" on public.blocked_slots
  for select to anon, authenticated using (true);

-- Public users can create a new booking only. No SELECT / UPDATE / DELETE
-- policy exists for anon, so phone numbers, addresses and vehicle numbers stay
-- private. The check clause stops spoofing status or payment state.
grant insert on public.bookings to anon, authenticated;
drop policy if exists "public inserts new booking" on public.bookings;
create policy "public inserts new booking" on public.bookings
  for insert to anon, authenticated
  with check (
    status = 'confirmed'
    and payment_status = 'unpaid'
    and payment_method in ('upi', 'cash')
    and vehicle_type in ('hatchback', 'sedan', 'suv', 'bike', 'scooter')
  );

-- Non-sensitive slot availability for direct anon reads (runs as owner so it
-- can see booking times without exposing customer columns).
create or replace view public.public_slot_availability
with (security_barrier = true) as
  select booking_date, slot_time, duration_minutes
  from public.bookings
  where status in ('confirmed', 'on_the_way');

revoke all on public.public_slot_availability from anon, authenticated;
grant select on public.public_slot_availability to anon, authenticated;

-- Server-side RPC: only the service role may call it.
revoke execute on function public.create_booking(
  date, time, text, text, text, text, text, boolean, boolean, text, text, text[]
) from public, anon, authenticated;
grant execute on function public.create_booking(
  date, time, text, text, text, text, text, boolean, boolean, text, text, text[]
) to service_role;

-- ============================================================================
-- Default catalog seed (safe to re-run; existing rows are kept as-is so admin
-- price edits are never overwritten).
-- ============================================================================
insert into public.packages (slug, name, tagline, description, badge, features_car, features_bike, active, sort_order)
values
  (
    'express-foam', 'Express Foam Wash', 'Fast, foamy, flawless.',
    'A quick exterior reset for dusty daily drivers. Snow-foam pre-soak, gentle contact wash and a streak-free dry — without blocking your whole day.',
    'Most booked',
    array['pH-neutral snow-foam pre-soak', 'Pressure rinse + two-bucket hand wash', 'Wheels, tyres and arches cleaned', 'Streak-free microfiber dry'],
    array['pH-neutral snow-foam pre-soak', 'Pressure rinse + gentle hand wash', 'Tank, fairing, wheels and engine fins cleaned', 'Chain wiped and microfiber dry'],
    true, 1
  ),
  (
    'deep-clean', 'Deep Clean Wash', 'The full inside-out clean.',
    'Our sweet-spot wash. The exterior foam wash plus wheel, cabin and trim care for a car or bike that feels properly fresh again.',
    'Best value',
    array['Everything in Express Foam Wash', 'Wheel arch degrease + tyre dressing', 'Cabin vacuum and dashboard wipe-down', 'Door jambs, mats and fuel cap cleaned'],
    array['Everything in Express Foam Wash', 'Chain degrease + chain lube', 'Seat, console and footpeg detailing', 'Tyre dressing and microfiber finish'],
    true, 2
  ),
  (
    'showroom-detail', 'Showroom Detail', 'Detail-day shine, at your door.',
    'A slow, thorough top-to-bottom detail with wax protection. Built for festival-ready finishes, road-trip returns and resale days.',
    null,
    array['Everything in Deep Clean Wash', 'Interior sanitisation and seat shampoo', 'High-pressure underbody rinse', 'Hand wax + trim and tyre dressing'],
    array['Everything in Deep Clean Wash', 'Engine bay degrease and detail', 'Underbody and swingarm rinse', 'Hand wax + metal polish'],
    true, 3
  )
on conflict (slug) do nothing;

insert into public.package_prices (package_slug, vehicle_type, price, duration_minutes)
values
  ('express-foam', 'hatchback', 349, 45),
  ('express-foam', 'sedan',     399, 45),
  ('express-foam', 'suv',       449, 50),
  ('express-foam', 'bike',      149, 30),
  ('express-foam', 'scooter',   149, 30),
  ('deep-clean',   'hatchback', 549, 70),
  ('deep-clean',   'sedan',     649, 75),
  ('deep-clean',   'suv',       749, 85),
  ('deep-clean',   'bike',      249, 45),
  ('deep-clean',   'scooter',   249, 45),
  ('showroom-detail', 'hatchback', 899, 75),
  ('showroom-detail', 'sedan',     1099, 80),
  ('showroom-detail', 'suv',       1299, 90),
  ('showroom-detail', 'bike',      399, 60),
  ('showroom-detail', 'scooter',   399, 60)
on conflict (package_slug, vehicle_type) do nothing;

insert into public.addons (slug, name, description, price, duration_minutes, applies_to, active, sort_order)
values
  ('interior-sanitize', 'Interior Sanitization', 'Antibacterial wipe-down of the dashboard, console, door pads and seats. Cars only.', 299, 20, 'car', true, 1),
  ('underbody-rinse', 'Underbody Rinse', 'High-pressure flush of wheel arches and underbody to clear mud and road grime. Cars only.', 149, 10, 'car', true, 2),
  ('waterless-wash', 'Waterless Wash', 'Rinseless polymer wash with plush microfibers — the smart pick when there is no water tap at your parking spot.', 99, 15, 'both', true, 3),
  ('chain-lube', 'Chain Lube & Polish', 'Degrease, lubricate and wipe-down of the chain and sprockets for a quieter, smoother ride. Two-wheelers only.', 99, 10, 'two_wheeler', true, 4)
on conflict (slug) do nothing;
