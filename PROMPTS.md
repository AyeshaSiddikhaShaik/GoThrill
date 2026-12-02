# Engineering Prompt & Decision Log (`PROMPTS.md`)

This log records key AI-assisted prompts, generated outputs, issues caught during review or testing, and verified engineering changes made across the **VEIL** reservation backend.

---

## Entry 1 — 2026-12-02: Schema & Idempotency Key Scope (`user_id` vs. Global Uniqueness)
- **Commit:** [`4ff60f0`](https://github.com/AyeshaSiddikhaShaik/veil-experiences/commit/4ff60f0)
- **What I asked for:** Define the PostgreSQL schema and idempotent migration script for users, events, and reservations supporting transactional seat holds and idempotent confirmation.
- **What the tool produced:** An initial `reservations` table layout with a globally unique `idempotency_key` column constraint rather than scoping uniqueness per user.
- **What was wrong with it:** A table-wide unique `idempotency_key` can cause cross-user collisions if two different users submit the same key (for example, `"confirm-1"` or colliding test/client keys), making another user's request collide with an unrelated user's reservation.
- **What I did instead:** Scoped idempotency uniqueness to `(user_id, idempotency_key)` in `db/schema.sql`, added an idempotent migration step in `db/schema.sql` and `scripts/apply-schema.mjs` to replace any legacy global unique index on `idempotency_key` with a composite unique index on `(user_id, idempotency_key)`, and verified the index in PostgreSQL.

---

## Entry 2 — 2026-12-02: Transactional Holds, Idempotent Confirm & Ownership Checks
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