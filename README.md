# VEIL

### GO BEYOND THE ORDINARY

VEIL is a fictional timed-entry reservation platform for immersive light,
spatial, and sensory experiences, built for the Snovasys Fresher Hiring
Challenge 2026. NOCTURNA, VOID, LUNAR, THE LOST ROOM, and DREAMSCAPE are
fictional demo experiences.

## Foundation

- Next.js App Router, TypeScript, and Tailwind CSS
- PostgreSQL with parameterized SQL and explicit transactions
- bcrypt password hashing and signed, HTTP-only session cookies
- Authenticated event creation and public event discovery/details APIs
- Transactional holds, confirmation, cancellation, and per-user reservations
- PostgreSQL schema setup and an API smoke test

The reservation hold/confirmation engine and final user interface are not part
of this foundation phase.

## Setup

Requirements: Node.js 20.9 or newer and a PostgreSQL database.

1. Install packages: `npm install`
2. Copy `.env.example` to `.env`.
3. Set `DATABASE_URL` to your PostgreSQL connection string. For Neon, use its
   pooled or direct connection URL with SSL enabled.
4. Set `SESSION_SECRET` to a private random value of at least 32 characters.
   Generate one with:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

5. Apply the idempotent schema: `npm run db:schema`
6. Start the development server: `npm run dev`
7. In another terminal, run the API smoke and reservation tests.

The app is available at `http://localhost:3000`. To smoke-test a different
server URL, set `BASE_URL` before running the test.
`HOLD_TTL_SECONDS` optionally configures hold expiry (default `120`).

## API

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Check database connectivity |
| POST | `/api/auth/signup` | Public | Create an account and start a session |
| POST | `/api/auth/login` | Public | Start a session |
| POST | `/api/auth/logout` | Public | Clear the session cookie |
| GET | `/api/auth/me` | Session | Return the authenticated user |
| POST | `/api/events` | Session | Create an event |
| GET | `/api/events` | Public | List events after releasing expired holds |
| GET | `/api/events/{id}` | Public | Read event and inventory reconciliation |
| POST | `/api/events/{id}/holds` | Session | Atomically hold seats |
| POST | `/api/holds/{id}/confirm` | Session | Idempotently confirm an owned hold |
| POST | `/api/reservations/{id}/cancel` | Session | Cancel an owned hold or booking |
| GET | `/api/me/reservations` | Session | List the current user's bookings and holds |

Signup and login expect JSON with `email` and `password`; signup also requires
`name`. Event creation expects `title`, `subtitle`, `category`,
`total_capacity` (positive integer), and `starts_at` (date-time string).
Identity comes only from the verified session cookie, never a request-supplied
user ID.

## Reservation guarantees

- **G1 — No oversell:** Hold creation conditionally decrements inventory in the
  same transaction that inserts the hold.
- **G2 — TTL expiry:** Holds use the server-configured TTL; lazy expiry marks
  them `EXPIRED` and restores seats in one transaction.
- **G3 — Idempotency:** Confirmation keys are unique per user, and concurrent
  retries return the same confirmed reservation.
- **G4 — Ownership:** Confirmation and cancellation lock the reservation and
  check its owner against the verified session.
- **G5 — Reconciliation:** Event details expose active held seats and confirmed
  seats. The invariant is
  `total_capacity = available_seats + active_held_seats + confirmed_seats`.

## Tests

Run the integration suite against a running server and the configured
PostgreSQL database:

```powershell
npm run test:smoke
npm run test:reservation
npm test
```

The reservation suite shortens only its own test hold in PostgreSQL to verify
expiry without waiting for the production TTL. It creates uniquely named users
and events and removes those fixtures when it finishes.
