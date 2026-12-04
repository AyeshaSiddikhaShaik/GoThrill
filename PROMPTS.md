# Engineering Prompt & Decision Log (`PROMPTS.md`)

This log records key AI-assisted prompts, generated outputs, issues caught during review or testing, and verified engineering changes made across **GoThrill** (`"Book the bold stuff.."`).

---

## Entry 1 — Schema & Idempotency Key Scope (`user_id` vs. Global Uniqueness)
- **Reference Commit:** `4ff60f0` (`https://github.com/AyeshaSiddikhaShaik/gothrill/commit/4ff60f0`)
- **What I asked for:** Define the PostgreSQL schema and idempotent migration script for users, events, and reservations supporting transactional seat holds and idempotent confirmation.
- **What the tool produced:** An initial `reservations` table layout with a globally unique `idempotency_key` column constraint rather than scoping uniqueness per user.
- **What was wrong with it:** A table-wide unique `idempotency_key` can cause cross-user collisions if two different users submit the same key (for example, `"confirm-1"` or colliding test/client keys), making another user's request collide with an unrelated user's reservation.
- **What I did instead:** Scoped idempotency uniqueness to `(user_id, idempotency_key)` in `db/schema.sql`, added an idempotent migration step in `db/schema.sql` and `scripts/apply-schema.mjs` to replace any legacy global unique index on `idempotency_key` with a composite unique index on `(user_id, idempotency_key)`, and verified the index in PostgreSQL.

---

## Entry 2 — Transactional Holds, Idempotent Confirm & Ownership Checks
- **Reference Commits:** `85d8681`, `1da081a`, `2e3d969` (`https://github.com/AyeshaSiddikhaShaik/gothrill`)
- **What I asked for:** Implement transactional hold creation, idempotent confirmation, ownership-verified cancellation, and user-scoped reservation lookup so concurrent requests cannot oversell seats and retries do not duplicate bookings.
- **What the tool produced:** Transaction-based reservation handlers in `lib/reservations.ts` and API routes under `app/api/events/[id]/holds/`, `app/api/holds/[id]/confirm/`, `app/api/reservations/[id]/cancel/`, and `app/api/me/reservations/`.
- **What was wrong with it:** Any reservation state transition (`hold`, `confirm`, `cancel`) must strictly verify `user_id` from the authenticated session (`lib/auth.ts`), reject non-owners with `403`, enforce positive seat counts and capacity limits inside database transactions, and ensure duplicate confirmation calls with the same `(user_id, idempotency_key)` return the existing confirmed result rather than creating a second booking.
- **What I did instead:** Kept all state mutations inside explicit PostgreSQL transactions (`BEGIN` / `COMMIT` / `ROLLBACK`), derived `userId` from the verified session rather than trusting client payload fields, enforced `403` ownership checks on confirm and cancel routes, and verified the behavior with `npm run test:reservation`.

---

## Entry 3 — Expiry & Concurrency Test Timing (`tests/reservation.test.mjs`)
- **Reference Commit:** `39569e1` (`https://github.com/AyeshaSiddikhaShaik/gothrill/commit/39569e1`)
- **What I asked for:** Build an automated integration test suite covering `G1` (no oversell under concurrent holds), `G2` (TTL expiry and lazy seat release), `G3` (idempotent confirmation retries), `G4` (cross-user `403` ownership enforcement), and `G5` (invalid hold rejection and cancellation seat reconciliation).
- **What the tool produced:** An initial `G2` expiry test in `tests/reservation.test.mjs` that computed a wait duration from a PostgreSQL timestamp string.
- **What was wrong with it:** Timestamp parsing/clock difference produced a `0 ms` wait in the probe, asserting expiration before the hold had actually expired in PostgreSQL and causing a false test failure.
- **What I did instead:** Updated `G2` in `tests/reservation.test.mjs` to shorten only its own test hold row, wait `2.2` seconds, verify expiration in PostgreSQL, and then assert that expired seats become available for re-holding while stale confirmation returns `410`. Re-ran `npm run test:reservation` and `npm test` against live Neon PostgreSQL until all checks passed.

---

## Entry 4 — Repository & Documentation Accuracy (`PROMPTS.md` Discipline)
- **Reference Commit:** `5d2c7b0` (`https://github.com/AyeshaSiddikhaShaik/gothrill/commit/5d2c7b0`)
- **What I asked for:** Document setup instructions, architecture, and `G1–G5` guarantees in `README.md` and maintain an accurate prompt log tied to real commits.
- **What the tool produced:** `README.md` with setup, environment, test, and architecture sections, alongside candidate notes for `PROMPTS.md`.
- **What was wrong with it:** Generic or fabricated "bad AI output" entries would not match real diffs or test runs, and `lib/` was initially ignored by Git due to a Python `.gitignore` rule until removed before staging.
- **What I did instead:** Removed `lib/` from `.gitignore` before committing, committed the backend and test layers in atomic commits, and recorded only verified engineering issues (`(user_id, idempotency_key)` scoping, session-based ownership enforcement, and the `G2` test wait fix) linked to real commit hashes.

---

## Entry 5 — Backward-Compatible Event Metadata vs. Existing API & Test Contracts
- **What I asked for:** Extend events (`db/schema.sql`, `lib/events.ts`, `app/api/events/route.ts`) to support `venue`, `city`, and `description` while preserving existing event creation callers, live seat fields, and `G1–G5` guarantees.
- **What the tool produced:** Schema and route changes introducing optional metadata fields for experiences.
- **What was wrong with it:** Making new metadata fields required or altering existing response shapes/defaults can break existing `POST /api/events` callers, smoke checks (`tests/smoke.mjs`), or seat reconciliation assumptions (`G5`).
- **What I did instead:** Kept `venue`, `city`, and `description` backward-compatible with safe defaults/optional handling so existing event creation and `G1–G5` reservation invariants remain untouched.

---

## Entry 6 — Idempotent Seeding Without Clobbering Live Seat Inventory (`G5`)
- **Context:** Seeding a demo user account and initial limited-capacity experiences (`scripts/seed.mjs`) so evaluators can test flows immediately without manual setup.
- **What was wrong with naive AI seeding:** A seed script that overwrites `total_capacity`, `available_seats`, or event start times on re-runs—or duplicates seeded events—would corrupt live seat counts and break `G5` (`available = capacity - active_holds - confirmed_bookings`).
- **What I did instead:** Made `npm run seed` (`scripts/seed.mjs`) idempotent and non-destructive on re-runs so existing capacity, available seats, start times, and reservations stay intact, and verified with `npm test` and `npm run build`.

---

## Entry 7 — Independent Verification of Guarantees (`G1–G5`) & Production Build
- **What I asked for:** Verify all five reservation guarantees (`G1` no oversell under concurrency, `G2` hold TTL expiry and seat release, `G3` idempotent confirmation retries, `G4` owner-only enforcement with `403`, and `G5` seat reconciliation) plus production build cleanliness after schema and seed updates.
- **What the tool produced:** Automated smoke and integration test runs (`npm test`) and production build output (`npm run build`).
- **What was wrong with it:** Passing a happy-path click or unit check is not enough if concurrent holds race, expired holds still block seats, or TypeScript/build issues slip in.
- **What I did instead:** Ran `npm test` and `npm run build` against the database-backed routes to confirm all guarantees pass and production compilation succeeds cleanly before starting frontend work.

---

## Entry 8 — GoThrill Rebrand, Explorer vs. Organizer Role Gating & Per-Person Pricing (`price_inr`)
- **What I asked for:** Rebrand the platform to **GoThrill** (`"Book the bold stuff.."`), separate **Adventure Explorer** and **Organizer** roles with strict `/host` gating, and add optional `price_inr` per-person pricing with preset fallbacks and multi-seat totals without changing reservation logic.
- **What the tool produced:** Role-aware login/signup flows, host dashboard gating, schema/API support for non-negative integer `price_inr` (including `₹0`), and UI pricing displays across catalog cards, detail views, and totals.
- **What was wrong with it:** Single-seat pricing risked being repeated awkwardly or breaking when older events had no `price_inr` stored yet, and concurrent typecheck/build runs could race on generated Next.js types.
- **What I did instead:** Added additive `price_inr` handling with preset fallbacks, kept reservation and `G1–G5` backend logic untouched, verified non-negative integer validation and `₹0` support, and ran `npx tsc --noEmit`, `npm test`, `npm run build`, and `git diff --check`.

---

## Entry 9 — Organizer Session Deletion & Explorer Refund Tracking
- **What I asked for:** Allow organizers to delete sessions from their dashboard while protecting explorers who confirmed a booking so they can see session removal and track/request a refund rather than losing money silently.
- **What the tool produced:** Ownership-verified session deletion on the host side, safe hold release, and refund-request tracking surfaced in the explorer's reservations view.
- **What was wrong with it:** Because no live payment gateway is integrated, automated money transfer cannot happen on its own, and altering core reservation rules could disrupt `G1–G5` guarantees.
- **What I did instead:** Used additive refund-request tracking on confirmed bookings when an organizer deletes a session while keeping `G1–G5` tests and core hold/confirm/cancel invariants intact.

---

## Entry 10 — Data-Grounded `Ask GoThrill` Assistant & Refund Guidance
- **What I asked for:** Add refund policy and timeline guidance (`3–5 business days`), user detail prompts, and live booking awareness into the **Ask GoThrill** assistant without adding paid external LLM APIs or touching protected reservation/test files.
- **What the tool produced:** A deterministic **Ask GoThrill** assistant (`components/GoThrillAssistant.tsx`) with refund quick prompts, `3–5 business days` refund timeline reassurance, required user verification details, links to `/reservations`, and read-only booking/event lookup.
- **What was wrong with it:** Free-form or ungrounded chat answers could invent policy terms or touch protected backend/test routes.
- **What I did instead:** Kept all answers grounded in app data and refund policy rules, left protected backend and test files untouched, and re-verified `npx tsc --noEmit`, `npm test`, `npm run build`, and `git diff --check`.git add PROMPTS.md
