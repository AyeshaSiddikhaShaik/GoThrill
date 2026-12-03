CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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
  starts_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS venue TEXT NOT NULL DEFAULT 'VEIL Studio';

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'New York';

CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id),
  user_id UUID NOT NULL REFERENCES users(id),
  seats INTEGER NOT NULL CHECK (seats > 0),
  status TEXT NOT NULL CHECK (status IN ('HELD', 'CONFIRMED', 'CANCELLED', 'EXPIRED')),
  expires_at TIMESTAMPTZ NOT NULL,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS reservations_event_status_expiry_idx
  ON reservations (event_id, status, expires_at);

CREATE INDEX IF NOT EXISTS reservations_user_created_idx
  ON reservations (user_id, created_at DESC);

ALTER TABLE reservations
  DROP CONSTRAINT IF EXISTS reservations_idempotency_key_key;

CREATE UNIQUE INDEX IF NOT EXISTS reservations_user_idempotency_idx
  ON reservations (user_id, idempotency_key);
