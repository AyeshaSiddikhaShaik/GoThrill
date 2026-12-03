# Engineering Prompt & Decision Log (`PROMPTS.md`)

This log records key AI-assisted prompts, generated outputs, issues caught during review or testing, and verified engineering changes made across the **VEIL** reservation backend.

---

## Entry 1 — 2026-12-01: Schema & Idempotency Key Scope (`user_id` vs. Global Uniqueness)
- **Commit:** [`4ff60f0`](https://github.com/AyeshaSiddikhaShaik/veil-experiences/commit/4ff60f0)
- **What I asked for:** Define the PostgreSQL schema and idempotent migration script for users, events, and reservations supporting transactional seat holds and idempotent confirmation.
- **What the tool produced:** An initial `reservations` table layout with a globally unique `idempotency_key` column constraint rather than scoping uniqueness per user.
- **What was wrong with it:** A table-wide unique `idempotency_key` can cause cross-user collisions if two different users submit the same key (for example, `"confirm-1"` or colliding test/client keys), making another user's request collide with an unrelated user's reservation.
- **What I did instead:** Scoped idempotency uniqueness to `(user_id, idempotency_key)` in `db/schema.sql`, added an idempotent migration step in `db/schema.sql` and `scripts/apply-schema.mjs` to replace any legacy global unique index on `idempotency_key` with a composite unique index on `(user_id, idempotency_key)`, and verified the index in PostgreSQL.

---

## Entry 2 — 2026-12-01: Transactional Holds, Idempotent Confirm & Ownership Checks
- **Commits:** [`85d8681`](https://github.com/AyeshaSiddikhaShaik/veil-experiences/commit/85d8681), [`1da081a`](https://github.com/AyeshaSiddikhaShaik/veil-experiences/commit/1da081a), [`2e3d969`](https://github.com/AyeshaSiddikhaShaik/veil-experiences/commit/2e3d969)
- **What I asked for:** Implement transactional hold creation, idempotent confirmation, ownership-verified cancellation, and user-scoped reservation lookup so concurrent requests cannot oversell seats and retries do not duplicate bookings.
- **What the tool produced:** Transaction-based reservation handlers in `lib/reservations.ts` and API routes under `app/api/events/[id]/holds/`, `app/api/holds/[id]/confirm/`, `app/api/reservations/[id]/cancel/`, and `app/api/me/reservations/`.
- **What was wrong with it:** Any reservation state transition (`hold`, `confirm`, `cancel`) must strictly verify `user_id` from the authenticated session (`lib/auth.ts`), reject non-owners with `403`, enforce positive seat counts and capacity limits inside database transactions, and ensure duplicate confirmation calls with the same `(user_id, idempotency_key)` return the existing confirmed result rather than creating a second booking.
- **What I did instead:** Kept all state mutations inside explicit PostgreSQL transactions (`BEGIN` / `COMMIT` / `ROLLBACK`), derived `userId` from the verified session rather than trusting client payload fields, enforced `403` ownership checks on confirm and cancel routes, and verified the behavior with `npm run test:reservation`.

---

## Entry 3 — 2026-12-02: Expiry & Concurrency Test Timing (`tests/reservation.test.mjs`)
- **Commit:** [`39569e1`](https://github.com/AyeshaSiddikhaShaik/veil-experiences/commit/39569e1)
- **What I asked for:** Build an automated integration test suite covering `G1` (no oversell under concurrent holds), `G2` (TTL expiry and lazy seat release), `G3` (idempotent confirmation retries), `G4` (cross-user `403` ownership enforcement), and `G5` (invalid hold rejection and cancellation seat reconciliation).
- **What the tool produced:** An initial `G2` expiry test in `tests/reservation.test.mjs` that computed a wait duration from a PostgreSQL timestamp string.
- **What was wrong with it:** Timestamp parsing/clock difference produced a `0 ms` wait in the probe, asserting expiration before the hold had actually expired in PostgreSQL and causing a false test failure.
- **What I did instead:** Updated `G2` in `tests/reservation.test.mjs` to shorten only its own test hold row, wait `2.2` seconds, verify expiration in PostgreSQL, and then assert that expired seats become available for re-holding while stale confirmation returns `410`. Re-ran `npm run test:reservation` and `npm test` against live Neon PostgreSQL until all checks passed.

---

## Entry 4 — 2026-12-02: Repository & Documentation Accuracy (`PROMPTS.md` Discipline)
- **Commits:** [`5d2c7b0`](https://github.com/AyeshaSiddikhaShaik/veil-experiences/commit/5d2c7b0), plus the commit adding this `PROMPTS.md` file
- **What I asked for:** Document setup instructions, architecture, and `G1–G5` guarantees in `README.md` and maintain an accurate prompt log tied to real commits.
- **What the tool produced:** `README.md` with setup, environment, test, and architecture sections, alongside candidate notes for `PROMPTS.md`.
- **What was wrong with it:** Generic or fabricated "bad AI output" entries would not match real diffs or test runs, and `lib/` was initially ignored by Git due to a Python `.gitignore` rule until removed before staging.
- **What I did instead:** Removed `lib/` from `.gitignore` before committing, committed the backend and test layers in atomic commits, and recorded only verified engineering issues (`(user_id, idempotency_key)` scoping, session-based ownership enforcement, and the `G2` test wait fix) linked to real commit hashes.

<<<<<<< HEAD

---

=======
---

---
>>>>>>> cd95160 (docs(prompts): add entries.)

## Entry 5 — 2026-12-02: — Backward-Compatible Event Metadata vs. Existing API & Test Contracts
- **What I asked for:** Extend events (`db/schema.sql`, `lib/events.ts`, `app/api/events/route.ts`) to support `venue`, `city`, and `description` while preserving existing event creation callers, live seat fields, and `G1–G5` guarantees.
- **What the tool produced:** Schema and route changes introducing optional metadata fields for experiences.
- **What was wrong with it:** Making new metadata fields required or altering existing response shapes/defaults can break existing `POST /api/events` callers, smoke checks (`tests/smoke.mjs`), or seat reconciliation assumptions (`G5`).
- **What I did instead:** Kept `venue`, `city`, and `description` backward-compatible with safe defaults/optional handling so existing event creation and `G1–G5` reservation invariants remain untouched.

---

<<<<<<< HEAD
## Entry 6  — 2026-12-03: — Idempotent Seeding Without Clobbering Live Seat Inventory (`G5`)
=======
## Entry 6 — 2026-12-03: — Idempotent Seeding Without Clobbering Live Seat Inventory (`G5`)
>>>>>>> cd95160 (docs(prompts): add entries.)
- **Context:** Seeding a demo user account and initial limited-capacity experiences (`scripts/seed.mjs`) so evaluators can test flows immediately without manual setup.
- **What was wrong with naive AI seeding:** A seed script that overwrites `total_capacity`, `available_seats`, or event start times on re-runs—or duplicates seeded events—would corrupt live seat counts and break `G5` (`available = capacity - active_holds - confirmed_bookings`).
- **What I did instead:** Made `npm run seed` (`scripts/seed.mjs`) idempotent and non-destructive on re-runs so existing capacity, available seats, start times, and reservations stay intact, and verified with `npm test` and `npm run build`.

<<<<<<< HEAD
=======

---

>>>>>>> cd95160 (docs(prompts): add entries.)
---

## Entry 7 — 2026-12-03: Independent Verification of Guarantees (`G1–G5`) & Production Build
- **What I asked for:** Verify all five reservation guarantees (`G1` no oversell under concurrency, `G2` hold TTL expiry and seat release, `G3` idempotent confirmation retries, `G4` owner-only enforcement with `403`, and `G5` seat reconciliation) plus production build cleanliness after schema and seed updates.
- **What the tool produced:** Automated smoke and integration test runs (`npm test`) and production build output (`npm run build`).
- **What was wrong with it:** Passing a happy-path click or unit check is not enough if concurrent holds race, expired holds still block seats, or TypeScript/build issues slip in.
<<<<<<< HEAD
- **What I did instead:** Ran `npm test` and `npm run build` against the database-backed routes to confirm all guarantees pass and production compilation succeeds cleanly before starting frontend work.
=======
- **What I did instead:** Ran `npm test` and `npm run build` against the database-backed routes to confirm all guarantees pass and production compilation succeeds cleanly before starting frontend work.
>>>>>>> cd95160 (docs(prompts): add entries.)
