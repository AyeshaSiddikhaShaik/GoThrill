# VEIL — GO BEYOND THE ORDINARY

VEIL is a fictional timed-entry reservation platform for immersive light,
spatial, and sensory experiences, built for the Snovasys Fresher Hiring
Challenge 2026. Experiences, venues, and demo account data are fictional.

## Stack

- Next.js App Router, React, TypeScript, and Tailwind CSS
- PostgreSQL with explicit transactions
- Signed HTTP-only session cookies and bcrypt password hashing
- Six original local SVG installation artworks

## Local setup

Requirements: Node.js 20.9 or newer and a PostgreSQL database.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `DATABASE_URL` to your PostgreSQL URL. For Neon, use a connection URL
   with SSL enabled.
4. Set `SESSION_SECRET` to a private random value of at least 32 characters.
5. Apply the idempotent schema with `npm run db:schema`.
6. Seed demo data with `npm run seed`.
7. Start the server with `npm run dev`.

The demo account is **explorer@veil.example** / **VeilExplorer2026!**. The seed
command creates this account and six fictional experiences. It is safe to run
again: matching events keep their capacity, availability, start times, and
reservations; only descriptive metadata is refreshed.

## Frontend routes

| Route | Purpose |
|---|---|
| `/login` | Sign in or create an account; includes a demo-account autofill |
| `/` | Authenticated experiences catalogue with search and category filters |
| `/experiences/{id}` | Experience details, timed seat hold, countdown, and confirmation |
| `/reservations` | Current user's active holds, confirmed bookings, and history |
| `/host` | Authenticated event creation with capacity, venue, date, and description |

Protected pages redirect unauthenticated visitors to `/login`. After sign-in or
sign-up, a short, skippable threshold animation welcomes the user into the
catalogue; reduced-motion preferences are respected.

All six artworks are local files in `public/art/veil-1.svg` through
`public/art/veil-6.svg`; no external image service or WebGL dependency is used.

## API

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Check database connectivity |
| POST | `/api/auth/signup` | Public | Create an account and start a session |
| POST | `/api/auth/login` | Public | Start a session |
| POST | `/api/auth/logout` | Public | Clear the session cookie |
| GET | `/api/auth/me` | Session | Return the authenticated user |
| POST | `/api/events` | Session | Create an event |
| GET | `/api/events` | Public | List events and live availability |
| GET | `/api/events/{id}` | Public | Read event and reconciled inventory |
| POST | `/api/events/{id}/holds` | Session | Atomically hold seats |
| POST | `/api/holds/{id}/confirm` | Session | Idempotently confirm an owned hold |
| POST | `/api/reservations/{id}/cancel` | Session | Cancel an owned hold or booking |
| GET | `/api/me/reservations` | Session | List the current user's reservations |

Event creation accepts `title`, `subtitle`, `category`, `total_capacity`, and
`starts_at`; `description`, `venue`, and `city` are also supported. Existing
event creation clients retain their original required fields. Database schema
migrations add metadata columns with defaults, and inventory remains protected
by the existing capacity checks and transactional reservation lifecycle.

`HOLD_TTL_SECONDS` optionally configures the hold duration (default `120`).

## Reservation guarantees

- **G1 — No oversell:** Seat holds conditionally decrement inventory in the
  transaction that creates the hold.
- **G2 — TTL expiry:** Lazy expiry marks holds `EXPIRED` and restores seats in
  one transaction.
- **G3 — Idempotency:** Confirmation keys are unique per user; retries return
  the same booking.
- **G4 — Ownership:** Confirmation and cancellation check the authenticated
  session against the locked reservation.
- **G5 — Reconciliation:** `total_capacity = available_seats +
  active_held_seats + confirmed_seats`.

## Verification

Start the app with `npm run dev`, then run:

```powershell
npm run seed
npm run test:smoke
npm run test:reservation
npm test
npx tsc --noEmit
npm run build
```

The integration suites require the configured PostgreSQL database and a
running local server. The reservation suite shortens only its own test hold to
exercise expiry and cleans up its temporary users and events.
