import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import "dotenv/config";
import pg from "pg";

const baseUrl = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const email = `smoke-${randomUUID()}@example.test`;
const password = "VeilSmokeTest-2026!";
const title = `VEIL Smoke Test ${randomUUID()}`;
const pool = process.env.DATABASE_URL
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
  : null;

function sessionCookie(response) {
  const cookie = response.headers.get("set-cookie");
  assert.ok(cookie?.startsWith("veil_session="), "response should set the session cookie");
  return cookie.split(";", 1)[0];
}

async function request(path, options = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });
}

try {
  const health = await request("/api/health");
  assert.equal(health.status, 200, "health should report a reachable database");
  assert.deepEqual(await health.json(), { status: "ok", database: "connected" });

  const signup = await request("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ name: "VEIL Smoke Test", email, password })
  });
  assert.equal(signup.status, 201, "signup should create an account");
  assert.ok(sessionCookie(signup));

  const login = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  assert.equal(login.status, 200, "login should accept the new account credentials");
  const cookie = sessionCookie(login);

  const eventPayload = {
    title,
    subtitle: "Fictional demo content",
    category: "Demo",
    total_capacity: 17,
    starts_at: "2030-01-01T20:00:00.000Z"
  };
  const created = await request("/api/events", {
    method: "POST",
    headers: { cookie },
    body: JSON.stringify(eventPayload)
  });
  assert.equal(created.status, 201, "authenticated event creation should succeed");
  const { event } = await created.json();
  assert.equal(event.total_capacity, 17);
  assert.equal(event.available_seats, 17);

  const invalidCapacity = await request("/api/events", {
    method: "POST",
    headers: { cookie },
    body: JSON.stringify({ ...eventPayload, total_capacity: 0 })
  });
  assert.equal(invalidCapacity.status, 400, "zero capacity should be rejected");

  console.log("Smoke test passed: health, signup, login, event creation, and capacity validation.");
} finally {
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const users = await client.query("SELECT id FROM users WHERE email = $1", [email]);
      if (users.rows[0]) {
        await client.query(
          `DELETE FROM reservations
           WHERE user_id = $1
              OR event_id IN (
                SELECT id FROM events WHERE organizer_id = $1 AND title = $2
              )`,
          [users.rows[0].id, title]
        );
        await client.query(
          "DELETE FROM events WHERE organizer_id = $1 AND title = $2",
          [users.rows[0].id, title]
        );
        await client.query("DELETE FROM users WHERE id = $1", [users.rows[0].id]);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("Failed to clean up smoke-test fixtures", error);
      process.exitCode = 1;
    } finally {
      client.release();
      await pool.end();
    }
  }
}
