CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'EXPLORER'
    CHECK (role IN ('EXPLORER', 'ORGANIZER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'EXPLORER'
    CHECK (role IN ('EXPLORER', 'ORGANIZER'));

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS password_reset_tokens_user_created_idx
  ON password_reset_tokens (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  venue TEXT NOT NULL DEFAULT 'VEIL Studio',
  city TEXT NOT NULL DEFAULT 'New York',
  total_capacity INTEGER NOT NULL CHECK (total_capacity > 0),
  available_seats INTEGER NOT NULL
    CHECK (available_seats >= 0 AND available_seats <= total_capacity),
  price_inr INTEGER CHECK (price_inr IS NULL OR price_inr >= 0),
  cancelled_at TIMESTAMPTZ,
  starts_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS venue TEXT NOT NULL DEFAULT 'VEIL Studio';

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'New York';

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS price_inr INTEGER
    CHECK (price_inr IS NULL OR price_inr >= 0);

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id),
  user_id UUID NOT NULL REFERENCES users(id),
  seats INTEGER NOT NULL CHECK (seats > 0),
  status TEXT NOT NULL CHECK (status IN ('HELD', 'CONFIRMED', 'CANCELLED', 'EXPIRED')),
  expires_at TIMESTAMPTZ NOT NULL,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ,
  refund_status TEXT NOT NULL DEFAULT 'NONE'
    CHECK (refund_status IN ('NONE', 'ELIGIBLE', 'REQUESTED')),
  refund_requested_at TIMESTAMPTZ
);

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS refund_status TEXT NOT NULL DEFAULT 'NONE'
    CHECK (refund_status IN ('NONE', 'ELIGIBLE', 'REQUESTED'));

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS refund_requested_at TIMESTAMPTZ;

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS contact_name TEXT;

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS contact_mobile TEXT;

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS contact_email TEXT;

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS participants JSONB;

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS coupon_code TEXT;

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS discount_inr INTEGER NOT NULL DEFAULT 0
    CHECK (discount_inr >= 0);

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS payment_method TEXT
    CHECK (payment_method IS NULL OR payment_method IN ('UPI', 'CARD', 'NET_BANKING', 'PAY_AT_BASE'));

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS sms_status TEXT NOT NULL DEFAULT 'NOT_CONFIGURED'
    CHECK (sms_status IN ('NOT_CONFIGURED', 'SENT', 'FAILED'));

CREATE INDEX IF NOT EXISTS reservations_event_status_expiry_idx
  ON reservations (event_id, status, expires_at);

CREATE INDEX IF NOT EXISTS reservations_user_created_idx
  ON reservations (user_id, created_at DESC);

ALTER TABLE reservations
  DROP CONSTRAINT IF EXISTS reservations_idempotency_key_key;

CREATE UNIQUE INDEX IF NOT EXISTS reservations_user_idempotency_idx
  ON reservations (user_id, idempotency_key);
