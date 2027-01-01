-- ============================================================================
-- F1 Car Wash · Supabase schema, RLS and booking RPC
-- Run this once in the Supabase SQL editor (or `supabase db push`) on a fresh
-- project, then run `npm run db:seed` to load the catalog and operator account.
--
-- Security model
--   • anon / authenticated: read-only access to active catalog tables and two
--     safe schedule views (busy slots + blocked slots). No access to bookings,
--     customers, admin users or counters.
--   • create_booking(): SECURITY DEFINER, executable only by service_role.
--     The Next.js server calls it with the service-role key after Zod
--     validation. Prices, durations, conflicts and the booking reference are
--     all computed inside the database under a per-date advisory lock.
--   • service_role: used only by server-side code; bypasses RLS.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ── Updated-at helper ───────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── Catalog ─────────────────────────────────────────────────────────────────
create table if not exists public.packages (
  slug text primary key,
  name text not null,
  tagline text not null default '',
  description text not null default '',
  badge text,
  features_car text[] not null default '{}'::text[],
  features_bike text[] not null default '{}'::text[],
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.package_prices (
  package_slug text not null
    references public.packages (slug) on update cascade on delete cascade,
  vehicle_type text not null
    check (vehicle_type in ('hatchback', 'sedan', 'suv', 'bike', 'scooter')),
  price integer not null check (price >= 0 and price <= 100000),
  duration_minutes integer not null check (duration_minutes between 15 and 180),
  updated_at timestamptz not null default now(),
  primary key (package_slug, vehicle_type)
);

create table if not exists public.addons (
  slug text primary key,
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0 and price <= 100000),
  duration_minutes integer not null check (duration_minutes between 0 and 120),
  applies_to text not null check (applies_to in ('car', 'two_wheeler', 'both')),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Admin users (email + bcrypt hash; sessions are stateless JWTs) ──────────
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null default 'Operator',
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Bookings ────────────────────────────────────────────────────────────────
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_ref text not null unique,
  customer_name text not null check (char_length(customer_name) between 2 and 70),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  vehicle_type text not null
    check (vehicle_type in ('hatchback', 'sedan', 'suv', 'bike', 'scooter')),
  vehicle_number text not null check (char_length(vehicle_number) between 6 and 15),
  address text not null check (char_length(address) between 12 and 240),
  has_water_tap boolean not null default true,
  has_power_socket boolean not null default false,
  package_slug text not null references public.packages (slug) on update cascade,
  package_name text not null,
  package_price integer not null check (package_price >= 0),
  addons jsonb not null default '[]'::jsonb check (jsonb_typeof(addons) = 'array'),
  addon_slugs text[] not null default '{}'::text[],
  addon_total integer not null default 0 check (addon_total >= 0),
  total_amount integer not null check (total_amount >= 0),
  duration_minutes integer not null check (duration_minutes between 15 and 600),
  booking_date date not null,
  slot_time time not null
    check (slot_time >= time '07:00' and slot_time <= time '18:00'),
  payment_method text not null check (payment_method in ('upi', 'cash')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'paid')),
  status text not null default 'confirmed'
    check (status in ('confirmed', 'on_the_way', 'completed', 'cancelled')),
  notes text,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_date_status_idx
  on public.bookings (booking_date, status);
create index if not exists bookings_date_slot_idx
  on public.bookings (booking_date, slot_time);
create index if not exists bookings_phone_idx
  on public.bookings (phone);
create index if not exists bookings_status_idx
  on public.bookings (status);

-- ── Blocked dates / hours ───────────────────────────────────────────────────
create table if not exists public.blocked_slots (
  id uuid primary key default gen_random_uuid(),
  blocked_date date not null,
  all_day boolean not null default false,
  start_time time,
  end_time time,
  reason text check (reason is null or char_length(reason) <= 120),
  created_at timestamptz not null default now(),
  check (
    (all_day and start_time is null and end_time is null)
    or (
      not all_day
      and start_time is not null
      and end_time is not null
      and start_time >= time '07:00'
      and end_time <= time '20:00'
      and end_time > start_time
      and extract(second from start_time) = 0
      and extract(second from end_time) = 0
    )
  )
);

create index if not exists blocked_slots_date_idx
  on public.blocked_slots (blocked_date);
-- At most one full-day block per date.
create unique index if not exists blocked_slots_one_all_day_per_date
  on public.blocked_slots (blocked_date)
  where all_day;

-- ── Booking reference counter (one row per year) ────────────────────────────
create table if not exists public.booking_counters (
  year integer primary key,
  last_number integer not null default 0 check (last_number >= 0)
);

-- ── updated_at triggers ─────────────────────────────────────────────────────
drop trigger if exists packages_set_updated_at on public.packages;
create trigger packages_set_updated_at
  before update on public.packages
  for each row execute function public.set_updated_at();

drop trigger if exists package_prices_set_updated_at on public.package_prices;
create trigger package_prices_set_updated_at
  before update on public.package_prices
  for each row execute function public.set_updated_at();

drop trigger if exists addons_set_updated_at on public.addons;
create trigger addons_set_updated_at
  before update on public.addons
  for each row execute function public.set_updated_at();

drop trigger if exists admin_users_set_updated_at on public.admin_users;
create trigger admin_users_set_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- ============================================================================
-- create_booking RPC
-- Recomputes price + duration from the catalog, enforces operating hours,
-- booking window, lead time, blocks and overlaps, and generates F1-YYYY-NNNN.
-- ============================================================================
create or replace function public.create_booking(
  p_booking_date date,
  p_slot_time time,
  p_customer_name text,
  p_phone text,
  p_vehicle_type text,
  p_vehicle_number text,
  p_address text,
  p_has_water_tap boolean,
  p_has_power_socket boolean,
  p_payment_method text,
  p_package_slug text,
  p_addon_slugs text[] default '{}'::text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ist timestamp := (now() at time zone 'Asia/Kolkata');
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_minutes integer := extract(hour from (now() at time zone 'Asia/Kolkata'))::int * 60
    + extract(minute from (now() at time zone 'Asia/Kolkata'))::int;
  v_year integer := extract(year from (now() at time zone 'Asia/Kolkata'))::int;
  v_group text;
  v_phone text;
  v_vehicle_number text;
  v_customer_name text;
  v_address text;
  v_pkg public.packages%rowtype;
  v_price public.package_prices%rowtype;
  v_addons jsonb := '[]'::jsonb;
  v_addon_slugs text[] := '{}'::text[];
  v_addon_total integer := 0;
  v_addon_minutes integer := 0;
  v_requested_addons integer := 0;
  v_requested_distinct integer := 0;
  v_valid_addons integer := 0;
  v_total integer;
  v_duration integer;
  v_start integer;
  v_end integer;
  v_has_block boolean := false;
  v_has_conflict boolean := false;
  v_number integer;
  v_ref text;
  v_booking_id uuid;
  v_created_at timestamptz;
begin
  -- ── Basic input validation ────────────────────────────────────────────────
  if p_booking_date is null then
    raise exception 'INVALID_DATE';
  end if;
  if p_slot_time is null then
    raise exception 'INVALID_SLOT';
  end if;

  v_customer_name := btrim(coalesce(p_customer_name, ''));
  v_address := btrim(coalesce(p_address, ''));
  v_vehicle_number := upper(regexp_replace(coalesce(p_vehicle_number, ''), '[^A-Za-z0-9]', '', 'g'));
  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if char_length(v_phone) = 12 and left(v_phone, 2) = '91' then
    v_phone := substr(v_phone, 3);
  elsif char_length(v_phone) = 11 and left(v_phone, 1) = '0' then
    v_phone := substr(v_phone, 2);
  end if;

  if p_vehicle_type is null or p_vehicle_type not in ('hatchback', 'sedan', 'suv', 'bike', 'scooter') then
    raise exception 'INVALID_VEHICLE';
  end if;
  v_group := case when p_vehicle_type in ('hatchback', 'sedan', 'suv') then 'car' else 'two_wheeler' end;

  if char_length(v_customer_name) < 2 or char_length(v_customer_name) > 70
     or v_customer_name !~ '^[A-Za-z][A-Za-z .''-]*$' then
    raise exception 'INVALID_CUSTOMER';
  end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'INVALID_PHONE';
  end if;
  if v_vehicle_number !~ '^(?=.*[A-Z])(?=.*[0-9])[A-Z0-9]{6,15}$' then
    raise exception 'INVALID_VEHICLE_NUMBER';
  end if;
  if char_length(v_address) < 12 or char_length(v_address) > 240 then
    raise exception 'INVALID_ADDRESS';
  end if;
  if p_payment_method is null or p_payment_method not in ('upi', 'cash') then
    raise exception 'INVALID_PAYMENT_METHOD';
  end if;

  -- ── Booking window, slot grid, operating hours and lead time ──────────────
  if p_booking_date < v_today or p_booking_date > v_today + 13 then
    raise exception 'INVALID_DATE';
  end if;
  if p_slot_time < time '07:00'
     or p_slot_time > time '18:00'
     or extract(minute from p_slot_time) <> 0
     or extract(second from p_slot_time) <> 0 then
    raise exception 'INVALID_SLOT';
  end if;

  v_start := extract(hour from p_slot_time)::int * 60 + extract(minute from p_slot_time)::int;
  if p_booking_date = v_today and v_start < v_minutes + 60 then
    raise exception 'INVALID_SLOT';
  end if;

  -- ── Package + price from the catalog (never trust client prices) ──────────
  select * into v_pkg
  from public.packages
  where slug = p_package_slug and active = true;
  if not found then
    raise exception 'INVALID_PACKAGE';
  end if;

  select * into v_price
  from public.package_prices
  where package_slug = p_package_slug and vehicle_type = p_vehicle_type;
  if not found then
    raise exception 'INVALID_PACKAGE';
  end if;

  -- ── Add-ons: dedupe, validate applicability and snapshot prices ───────────
  p_addon_slugs := coalesce(p_addon_slugs, '{}'::text[]);
  v_requested_addons := coalesce(array_length(p_addon_slugs, 1), 0);

  if v_requested_addons > 0 then
    select count(distinct s) into v_requested_distinct
    from unnest(p_addon_slugs) as s
    where s is not null and btrim(s) <> '';

    select count(distinct a.slug) into v_valid_addons
    from public.addons a
    where a.slug = any(p_addon_slugs)
      and a.active = true
      and (a.applies_to = 'both' or a.applies_to = v_group);

    if v_valid_addons <> v_requested_addons or v_requested_distinct <> v_requested_addons then
      raise exception 'INVALID_ADDON';
    end if;

    select
      coalesce(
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
      coalesce(sum(a.duration_minutes), 0)::int,
      coalesce(array_agg(a.slug order by a.sort_order, a.slug), '{}'::text[])
    into v_addons, v_addon_total, v_addon_minutes, v_addon_slugs
    from public.addons a
    where a.slug = any(p_addon_slugs)
      and a.active = true
      and (a.applies_to = 'both' or a.applies_to = v_group);
  end if;

  v_total := v_price.price + v_addon_total;
  v_duration := v_price.duration_minutes + v_addon_minutes;
  -- Candidate occupies [start, start + duration + 30 minute travel buffer).
  v_end := v_start + v_duration + 30;
  if v_end > 20 * 60 then
    raise exception 'INVALID_SLOT';
  end if;

  -- ── Serialize bookings for this date ──────────────────────────────────────
  perform pg_advisory_xact_lock(hashtextextended('f1_booking_date:' || p_booking_date::text, 0));

  -- ── Blocked dates / hours ─────────────────────────────────────────────────
  select exists (
    select 1
    from public.blocked_slots b
    where b.blocked_date = p_booking_date
      and (
        b.all_day
        or (
          b.start_time is not null
          and b.end_time is not null
          and (extract(hour from b.start_time)::int * 60 + extract(minute from b.start_time)::int) < v_end
          and v_start < (extract(hour from b.end_time)::int * 60 + extract(minute from b.end_time)::int)
        )
      )
  ) into v_has_block;
  if v_has_block then
    raise exception 'SLOT_BLOCKED';
  end if;

  -- ── Overlap with existing confirmed / on-the-way bookings ─────────────────
  select exists (
    select 1
    from public.bookings bk
    where bk.booking_date = p_booking_date
      and bk.status in ('confirmed', 'on_the_way')
      and (
        (extract(hour from bk.slot_time)::int * 60 + extract(minute from bk.slot_time)::int) < v_end
        and v_start < (
          extract(hour from bk.slot_time)::int * 60
          + extract(minute from bk.slot_time)::int
          + bk.duration_minutes
          + 30
        )
      )
  ) into v_has_conflict;
  if v_has_conflict then
    raise exception 'SLOT_TAKEN';
  end if;

  -- ── Reference number (atomic counter increment) ───────────────────────────
  insert into public.booking_counters (year, last_number)
  values (v_year, 1)
  on conflict (year)
  do update set last_number = public.booking_counters.last_number + 1
  returning last_number into v_number;

  v_ref := 'F1-' || v_year::text || '-' ||
    case when v_number < 10000 then lpad(v_number::text, 4, '0') else v_number::text end;

  -- ── Persist booking snapshot ──────────────────────────────────────────────
  insert into public.bookings (
    booking_ref,
    customer_name,
    phone,
    vehicle_type,
    vehicle_number,
    address,
    has_water_tap,
    has_power_socket,
    package_slug,
    package_name,
    package_price,
    addons,
    addon_slugs,
    addon_total,
    total_amount,
    duration_minutes,
    booking_date,
    slot_time,
    payment_method,
    payment_status,
    status
  )
  values (
    v_ref,
    v_customer_name,
    v_phone,
    p_vehicle_type,
    v_vehicle_number,
    v_address,
    coalesce(p_has_water_tap, true),
    coalesce(p_has_power_socket, false),
    v_pkg.slug,
    v_pkg.name,
    v_price.price,
    v_addons,
    v_addon_slugs,
    v_addon_total,
    v_total,
    v_duration,
    p_booking_date,
    p_slot_time,
    p_payment_method,
    'unpaid',
    'confirmed'
  )
  returning id, created_at into v_booking_id, v_created_at;

  return jsonb_build_object(
    'booking_ref', v_ref,
    'status', 'confirmed',
    'package_slug', v_pkg.slug,
    'package_name', v_pkg.name,
    'package_price', v_price.price,
    'vehicle_type', p_vehicle_type,
    'addons', v_addons,
    'addon_total', v_addon_total,
    'total', v_total,
    'duration_minutes', v_duration,
    'booking_date', p_booking_date,
    'slot_time', to_char(p_slot_time, 'HH24:MI'),
    'payment_method', p_payment_method,
    'created_at', v_created_at
  );
end;
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table public.packages enable row level security;
alter table public.package_prices enable row level security;
alter table public.addons enable row level security;
alter table public.admin_users enable row level security;
alter table public.bookings enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.booking_counters enable row level security;

-- Start from a clean slate on the tables this schema owns.
revoke all on table public.packages from anon, authenticated;
revoke all on table public.package_prices from anon, authenticated;
revoke all on table public.addons from anon, authenticated;
revoke all on table public.admin_users from anon, authenticated;
revoke all on table public.bookings from anon, authenticated;
revoke all on table public.blocked_slots from anon, authenticated;
revoke all on table public.booking_counters from anon, authenticated;

-- Service role (server-only key) has full access; RLS is bypassed for it.
grant usage on schema public to service_role;
grant select, insert, update, delete on table
  public.packages,
  public.package_prices,
  public.addons,
  public.admin_users,
  public.bookings,
  public.blocked_slots,
  public.booking_counters
to service_role;

-- Public catalog: read-only, active rows only.
grant select on table public.packages, public.package_prices, public.addons to anon, authenticated;

drop policy if exists "Public can read active packages" on public.packages;
create policy "Public can read active packages"
  on public.packages for select
  to anon, authenticated
  using (active = true);

drop policy if exists "Public can read prices for active packages" on public.package_prices;
create policy "Public can read prices for active packages"
  on public.package_prices for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.packages p
      where p.slug = package_prices.package_slug and p.active = true
    )
  );

drop policy if exists "Public can read active addons" on public.addons;
create policy "Public can read active addons"
  on public.addons for select
  to anon, authenticated
  using (active = true);

-- No policies at all on admin_users, bookings, blocked_slots, booking_counters:
-- with RLS enabled and no permissive policies, every anon/authenticated request
-- is denied. All access goes through the server-side service role.

-- ============================================================================
-- Safe public availability views
-- Owned by the migration role (table owner bypasses RLS), exposing ONLY the
-- non-sensitive schedule fields needed to calculate availability.
-- ============================================================================
create or replace view public.public_busy_slots
with (security_barrier = true) as
select
  booking_date,
  slot_time,
  duration_minutes
from public.bookings
where status in ('confirmed', 'on_the_way');

create or replace view public.public_blocked_slots
with (security_barrier = true) as
select
  blocked_date,
  all_day,
  start_time,
  end_time
from public.blocked_slots;

revoke all on table public.public_busy_slots, public.public_blocked_slots from anon, authenticated;
grant select on table public.public_busy_slots, public.public_blocked_slots to anon, authenticated;

comment on view public.public_busy_slots is
  'Safe availability projection: booking date, slot start and duration only. No customer data.';
comment on view public.public_blocked_slots is
  'Safe availability projection: blocked date/time windows only. No internal reasons.';

-- ============================================================================
-- Function privileges
-- ============================================================================
revoke all on function public.create_booking(
  date, time, text, text, text, text, text, boolean, boolean, text, text, text[]
) from public, anon, authenticated;
grant execute on function public.create_booking(
  date, time, text, text, text, text, text, boolean, boolean, text, text, text[]
) to service_role;

revoke all on function public.set_updated_at() from public, anon, authenticated;

-- Ask PostgREST to reload its schema cache.
notify pgrst, 'reload schema';
