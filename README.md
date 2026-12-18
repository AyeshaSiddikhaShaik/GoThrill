# GoThrill — Book the bold stuff.

GoThrill is a timed-entry adventure reservation demo built for the Snovasys
Fresher Hiring Challenge 2026. Its catalog features ten India-based outdoor
activities, local artwork, live event availability, and a PostgreSQL-backed
reservation flow. Activity rates and durations shown in the catalog are
indicative examples, not operator quotes. Organizers may optionally add a
per-person `price_inr` listing; it is informational and does not process payment.

## Stack

- Next.js App Router, React, TypeScript, and Tailwind CSS
- PostgreSQL with explicit SQL transactions
- Signed HTTP-only session cookies and bcrypt password hashing
- Local GoThrill adventure artwork; no paid AI or image service is required

## Local setup

Requirements: Node.js 20.9 or newer and a PostgreSQL database.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `DATABASE_URL` to your PostgreSQL URL. For Neon, use a connection URL
   with SSL enabled.
4. Set `SESSION_SECRET` to a private random value of at least 32 characters.
5. Apply the idempotent schema with `npm run db:schema`.
6. Seed the demo account and ten adventures with three session dates each using
   `npm run seed`.
7. Start the server with `npm run dev`.

The demo account is `explorer@veil.example` / `VeilExplorer2026!`. Sign in
manually; the login form does not autofill demo credentials. The account is an
Adventure Explorer and can browse and book but cannot publish events.

The seed is safe to rerun. Matching GoThrill events keep their capacity,
availability, start times, and reservations; descriptive fields are refreshed.
For each adventure, the seed also creates two additional future sessions with
morning and afternoon start times when those sessions are missing.
Retired VEIL events are removed only when they have no unexpired holds or
confirmed bookings. Events with active holds or confirmed bookings are retained.

## Account roles and pages

Choose **Adventure Explorer** or **Organizer** on the sign-in/sign-up card.
The selected role is stored on the account and included in the signed session.
Existing accounts receive the `EXPLORER` default when the schema is applied.

| Route | Purpose |
|---|---|
| `/login` | Sign in or create an Explorer or Organizer account |
| `/register` | Create an account with the illustrated sign-up experience |
| `/` | Authenticated home catalogue |
| `/experiences` | Public adventure catalog with locations and live sessions |
| `/experiences/{id}` | Public details; signed-in users can hold and confirm seats |
| `/why-go-thrill` | Booking, safety-information, and refund principles |
| `/reservations` | The signed-in user's active holds, tickets, and booking history |
| `/host` | Organizer-only session creation and hosted-session dashboard |

Explorers can browse public listings, hold and confirm available seats, and
manage their own bookings. Organizers can do the same and can also publish
sessions with a fixed seat capacity, venue, date, and description. The host
page and event-creation API both require an Organizer session. Newly published
sessions are returned by the public event API and appear in the catalog.

The UI always sends the selected role. For backward compatibility with the
existing API smoke client, signup API requests that omit `role` are treated as
Organizer signups; new clients should always send `EXPLORER` or `ORGANIZER`.

## API

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Check database connectivity |
| POST | `/api/auth/signup` | Public | Create an account and start a session |
| POST | `/api/auth/login` | Public | Authenticate and start a role-bearing session |
| POST | `/api/auth/logout` | Public | Clear the session cookie |
| GET | `/api/auth/me` | Session | Return the authenticated user and role |
| POST | `/api/events` | Organizer session | Create a fixed-capacity event |
| GET | `/api/events` | Public | List events and live availability |
| GET | `/api/events/{id}` | Public | Read event and reconciled inventory |
| POST | `/api/events/{id}/holds` | Session | Atomically hold seats |
| POST | `/api/holds/{id}/confirm` | Session | Idempotently confirm an owned hold |
| POST | `/api/reservations/{id}/cancel` | Session | Cancel an owned hold or booking |
| GET | `/api/me/reservations` | Session | List the current user's reservations |
| POST | `/api/me/reservations/{id}/refund` | Session | Record a refund request for an eligible organizer-cancelled booking |

Event creation accepts `title`, `subtitle`, `category`, `total_capacity`, and
`starts_at`; `description`, `venue`, and `city` are also supported.
`price_inr` is an optional non-negative integer and may be left `NULL` when a
rate is not listed. Confirmation optionally accepts a `booking_details` object
for contact and participant details, payment preference, and a promo code.
Promo discounts are calculated server-side. Selected dates and times always
point to a real published event session with its own inventory.
`HOLD_TTL_SECONDS` optionally configures the hold duration (default `120`).
Optional SMS confirmation uses Twilio when all three server-only variables are
configured: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and
`TWILIO_PHONE_NUMBER`. Without them the booking still confirms and the receipt
shows an SMS preview status. SMS delivery failure never rolls back a booking.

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

The role, price, and nullable reservation checkout/SMS metadata migrations are
additive; reservation inventory constraints, indexes, and hold/cancellation
transaction logic remain unchanged. Refund requests are recorded for
organizer-cancelled sessions; this demo does not transfer payments or process
refunds.

## Verification

With the configured PostgreSQL database available, run:

```powershell
npm run db:schema
npm run seed
npx tsc --noEmit
npm test
npm run build
git diff --check
```

`npm test` runs the smoke test and the reservation integration suite covering
G1–G5. Both suites require `DATABASE_URL`; the smoke test also requires the
local server to be running. Reservation tests clean up their temporary
accounts and events.
