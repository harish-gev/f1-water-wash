-- ============================================================================
-- F1 Water Wash — Normalized PostgreSQL Schema Migration (001)
-- Strict zero third-party branding / trademarks.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS admin_users (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email                 VARCHAR(255) NOT NULL UNIQUE,
    full_name             VARCHAR(160) NOT NULL,
    password_hash         TEXT NOT NULL,
    role                  VARCHAR(32) NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'customer')),
    is_active             BOOLEAN NOT NULL DEFAULT TRUE,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
    locked_until          TIMESTAMPTZ NULL,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id        UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    token_hash      CHAR(64) NOT NULL UNIQUE,
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin_id ON admin_sessions(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);

CREATE TABLE IF NOT EXISTS business_settings (
    key             VARCHAR(100) PRIMARY KEY,
    value           TEXT NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
    id              VARCHAR(80) PRIMARY KEY,
    name            VARCHAR(160) NOT NULL,
    category        VARCHAR(16) NOT NULL CHECK (category IN ('car', 'bike', 'both')),
    type            VARCHAR(16) NOT NULL CHECK (type IN ('base', 'addon')),
    price           NUMERIC(10, 2) NULL CHECK (price IS NULL OR price >= 0),
    duration_min    INTEGER NOT NULL DEFAULT 60 CHECK (duration_min > 0),
    description     TEXT NOT NULL DEFAULT '',
    highlights      JSONB NOT NULL DEFAULT '[]'::jsonb,
    image_url       VARCHAR(255) NOT NULL DEFAULT './assets/images/car-wash.jpg',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_services_active_cat ON services(is_active, category, sort_order);

CREATE TABLE IF NOT EXISTS bookings (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ref                  VARCHAR(40) NOT NULL UNIQUE,
    customer_name        VARCHAR(160) NOT NULL,
    mobile               VARCHAR(20) NOT NULL,
    vehicle_type         VARCHAR(16) NOT NULL CHECK (vehicle_type IN ('car', 'bike')),
    vehicle_model        VARCHAR(160) NOT NULL,
    registration_no      VARCHAR(40) NOT NULL DEFAULT '',
    total_snapshot       NUMERIC(10, 2) NULL CHECK (total_snapshot IS NULL OR total_snapshot >= 0),
    booking_date         DATE NOT NULL,
    time_slot            VARCHAR(20) NOT NULL,
    address              TEXT NOT NULL,
    landmark             VARCHAR(255) NOT NULL DEFAULT '',
    latitude             DOUBLE PRECISION NULL,
    longitude            DOUBLE PRECISION NULL,
    instructions         TEXT NOT NULL DEFAULT '',
    payment_method       VARCHAR(16) NOT NULL CHECK (payment_method IN ('UPI', 'Cash')),
    payment_status       VARCHAR(16) NOT NULL DEFAULT 'Unpaid' CHECK (payment_status IN ('Unpaid', 'Paid')),
    status               VARCHAR(32) NOT NULL DEFAULT 'Pending' CHECK (status IN (
                             'Pending', 'Confirmed', 'Cancellation Requested',
                             'Cancelled', 'Rejected', 'In Progress', 'Completed'
                         )),
    communication_status VARCHAR(32) NOT NULL DEFAULT 'Not Contacted' CHECK (communication_status IN (
                             'Not Contacted', 'Contacted', 'Awaiting Response', 'Confirmed'
                         )),
    admin_note           TEXT NOT NULL DEFAULT '',
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bookings_mobile ON bookings(mobile);
CREATE INDEX IF NOT EXISTS idx_bookings_date_slot ON bookings(booking_date, time_slot);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);

CREATE TABLE IF NOT EXISTS booking_items (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id             UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    service_id             VARCHAR(80) NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
    service_name_snapshot  VARCHAR(160) NOT NULL,
    price_snapshot         NUMERIC(10, 2) NULL CHECK (price_snapshot IS NULL OR price_snapshot >= 0),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_booking_items_booking_id ON booking_items(booking_id);

CREATE TABLE IF NOT EXISTS cancellation_requests (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id           UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    request_type         VARCHAR(16) NOT NULL CHECK (request_type IN ('cancel', 'reschedule')),
    reason               TEXT NOT NULL DEFAULT '',
    requested_date       DATE NULL,
    requested_time_slot  VARCHAR(20) NULL,
    status               VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    admin_note           TEXT NOT NULL DEFAULT '',
    resolved_by          UUID NULL REFERENCES admin_users(id) ON DELETE SET NULL,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at          TIMESTAMPTZ NULL
);
CREATE INDEX IF NOT EXISTS idx_cancel_reqs_booking_status ON cancellation_requests(booking_id, status);

CREATE TABLE IF NOT EXISTS payments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id      UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    method          VARCHAR(16) NOT NULL CHECK (method IN ('UPI', 'Cash')),
    amount          NUMERIC(10, 2) NULL CHECK (amount IS NULL OR amount >= 0),
    status          VARCHAR(16) NOT NULL DEFAULT 'Unpaid' CHECK (status IN ('Unpaid', 'Paid')),
    reference_note  VARCHAR(255) NOT NULL DEFAULT '',
    recorded_at     TIMESTAMPTZ NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_booking_unique ON payments(booking_id);

CREATE TABLE IF NOT EXISTS blocked_slots (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    blocked_date    DATE NOT NULL,
    time_slot       VARCHAR(20) NOT NULL,
    reason          VARCHAR(255) NOT NULL DEFAULT 'Blocked by admin',
    created_by      UUID NULL REFERENCES admin_users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_blocked_date_slot UNIQUE (blocked_date, time_slot)
);

CREATE TABLE IF NOT EXISTS faqs (
    id              VARCHAR(80) PRIMARY KEY,
    question        TEXT NOT NULL,
    answer          TEXT NOT NULL,
    is_highlight    BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gallery_items (
    id              VARCHAR(80) PRIMARY KEY,
    category        VARCHAR(16) NOT NULL CHECK (category IN ('car', 'bike')),
    title           VARCHAR(160) NOT NULL,
    subtitle        VARCHAR(255) NOT NULL DEFAULT '',
    image_url       VARCHAR(255) NOT NULL,
    focal_pos       VARCHAR(40) NOT NULL DEFAULT 'center',
    sort_order      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_activity_log (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id        UUID NULL REFERENCES admin_users(id) ON DELETE SET NULL,
    action          TEXT NOT NULL,
    entity_type     VARCHAR(64) NOT NULL DEFAULT '',
    entity_id       VARCHAR(120) NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON admin_activity_log(created_at DESC);
