import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import "dotenv/config";
import pg from "pg";

const { Pool } = pg;
const baseUrl = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const token = randomUUID();
const password = "VeilReservationTest-2026!";
const emails = Array.from(
  { length: 4 },
  (_, index) => `veil-test-${token}-${index}@example.test`
);
const eventTitles = [];
const users = [];
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { response_text: text };
    }
  }
  return { response, data };
}

function assertStatus(result, expected, message) {
  assert.equal(
    result.response.status,
    expected,
    `${message}: expected ${expected}, got ${result.response.status}; ${JSON.stringify(result.data)}`
  );
}

async function createUser(index) {
  const result = await api("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({
      name: "VEIL Reservation Test",
      email: emails[index],
      password
    })
  });
  assertStatus(result, 201, "test account signup");
  const cookie = result.response.headers.get("set-cookie");
  assert.ok(cookie?.startsWith("veil_session="), "signup should start a session");
  const user = result.data.user;
  assert.ok(user?.id, "signup should return a user id");
  users.push({ id: user.id, cookie: cookie.split(";", 1)[0] });
  return users[users.length - 1];
}

async function createEvent(user, capacity, label, priceInr) {
  const title = `VEIL_TEST_${token}_${label}`;
  eventTitles.push(title);
  const result = await api("/api/events", {
    method: "POST",
    headers: { cookie: user.cookie },
    body: JSON.stringify({
      title,
      subtitle: "Fictional integration-test experience",
      category: "Test",
      total_capacity: capacity,
      starts_at: "2035-01-01T20:00:00.000Z",
      ...(priceInr === undefined ? {} : { price_inr: priceInr })
    })
  });
  assertStatus(result, 201, `create ${label} event`);
  assert.ok(result.data.event?.id, "event creation should return an id");
  return result.data.event;
}

async function createHold(user, event, seats = 1) {
  return api(`/api/events/${event.id}/holds`, {
    method: "POST",
    headers: { cookie: user.cookie },
    body: JSON.stringify({ seats })
  });
}

async function eventDetails(event) {
  const result = await api(`/api/events/${event.id}`);
  assertStatus(result, 200, "load event reconciliation");
  return result.data.event;
}

function assertReconciled(event) {
  assert.equal(
    event.total_capacity,
    event.available_seats + event.active_held_seats + event.confirmed_seats,
    "event inventory must reconcile"
  );
}

async function confirm(user, holdId, key, keyInBody = false) {
  return api(`/api/holds/${holdId}/confirm`, {
    method: "POST",
    headers: {
      cookie: user.cookie,
      ...(keyInBody ? {} : { "Idempotency-Key": key })
    },
    ...(keyInBody ? { body: JSON.stringify({ idempotency_key: key }) } : {})
  });
}

async function cancel(user, reservationId) {
  return api(`/api/reservations/${reservationId}/cancel`, {
    method: "POST",
    headers: { cookie: user.cookie }
  });
}

async function checkDatabaseReservation(eventId, status) {
  const result = await pool.query(
    `SELECT COUNT(*)::INTEGER AS count
     FROM reservations
     WHERE event_id = $1 AND status = $2`,
    [eventId, status]
  );
  return result.rows[0].count;
}

async function run() {
  assert.ok(pool, "DATABASE_URL must be configured for reservation integration tests");

  const health = await api("/api/health");
  assertStatus(health, 200, "database health check");

  const [userA, userB, userC, userD] = await Promise.all(
    emails.map((_, index) => createUser(index))
  );

  const stressEvent = await createEvent(userA, 5, "stress");
  const stressResults = await Promise.all(
    Array.from({ length: 20 }, (_, index) =>
      createHold([userA, userB, userC, userD][index % 4], stressEvent)
    )
  );
  assert.equal(
    stressResults.filter((result) => result.response.status === 201).length,
    5,
    "exactly 5 concurrent holds should succeed"
  );
  assert.equal(
    stressResults.filter((result) => result.response.status === 409).length,
    15,
    "the remaining concurrent holds should conflict"
  );
  const stressDetails = await eventDetails(stressEvent);
  assert.equal(stressDetails.available_seats, 0);
  assertReconciled(stressDetails);
  console.log("G1 passed: 5 concurrent holds succeeded, 15 conflicted; inventory reconciles.");

  const expiryEvent = await createEvent(userA, 1, "expiry");
  const expiredHoldResult = await createHold(userA, expiryEvent);
  assertStatus(expiredHoldResult, 201, "create expiring hold");
  const expiredHold = expiredHoldResult.data.hold;
  assert.ok(expiredHoldResult.data.ttl_seconds > 0, "hold TTL must be positive");
  assert.equal(
    Math.round(
      (Date.parse(expiredHold.expires_at) - Date.parse(expiredHold.created_at)) /
        1000
    ),
    expiredHoldResult.data.ttl_seconds,
    "hold expiry should match the configured TTL"
  );
  const shortExpiry = await pool.query(
    `UPDATE reservations
     SET expires_at = now() + INTERVAL '2 seconds'
     WHERE id = $1 AND status = 'HELD'
     RETURNING expires_at`,
    [expiredHold.id]
  );
  assert.equal(shortExpiry.rowCount, 1, "test should shorten only its own hold");
  await new Promise((resolve) => setTimeout(resolve, 2200));
  const beforeExpiryRead = await pool.query(
    `SELECT reservation.status, reservation.expires_at <= now() AS is_expired,
            event.available_seats
     FROM reservations AS reservation
     JOIN events AS event ON event.id = reservation.event_id
     WHERE reservation.id = $1`,
    [expiredHold.id]
  );
  assert.equal(
    beforeExpiryRead.rows[0].is_expired,
    true,
    `test hold should be expired before lazy release: ${JSON.stringify(beforeExpiryRead.rows[0])}`
  );
  const releasedDetails = await eventDetails(expiryEvent);
  assert.equal(
    releasedDetails.available_seats,
    1,
    `expired hold should release its seat: ${JSON.stringify(releasedDetails)}`
  );
  assertReconciled(releasedDetails);
  const myReservations = await api("/api/me/reservations", {
    headers: { cookie: userA.cookie }
  });
  assertStatus(myReservations, 200, "list current user's reservations");
  const expiredFromList = myReservations.data.reservations.find(
    (reservation) => reservation.id === expiredHold.id
  );
  assert.equal(expiredFromList?.status, "EXPIRED");
  assert.equal(expiredFromList?.title, expiryEvent.title);
  assert.ok(
    myReservations.data.reservations.every(
      (reservation) => reservation.user_id === userA.id
    ),
    "reservation listing must be scoped to the current user"
  );
  const replacementHold = await createHold(userB, expiryEvent);
  assertStatus(replacementHold, 201, "another user should acquire the released seat");
  assertStatus(
    await confirm(userA, expiredHold.id, `expired-${token}`),
    410,
    "confirm expired hold"
  );
  assertReconciled(await eventDetails(expiryEvent));
  console.log("G2 passed: expired seats were released, re-held, and stale confirmation returned 410.");

  const confirmationEvent = await createEvent(userA, 1, "confirmation");
  const pendingHoldResult = await createHold(userA, confirmationEvent);
  assertStatus(pendingHoldResult, 201, "create hold for confirmation");
  const pendingHold = pendingHoldResult.data.hold;
  const key = `confirm-${token}`;

  assertStatus(
    await api(`/api/holds/${pendingHold.id}/confirm`, {
      method: "POST",
      headers: { cookie: userA.cookie }
    }),
    400,
    "confirm without an idempotency key"
  );
  assertStatus(await confirm(userB, pendingHold.id, key), 403, "other user confirming hold");
  assertStatus(await cancel(userB, pendingHold.id), 403, "other user cancelling hold");
  let row = await pool.query(
    "SELECT status FROM reservations WHERE id = $1",
    [pendingHold.id]
  );
  assert.equal(row.rows[0].status, "HELD", "unauthorized actions must not change hold state");
  assertReconciled(await eventDetails(confirmationEvent));

  const confirmations = await Promise.all(
    Array.from({ length: 5 }, () => confirm(userA, pendingHold.id, key))
  );
  for (const result of confirmations) assertStatus(result, 200, "idempotent confirmation");
  const bookingIds = confirmations.map((result) => result.data.booking?.id);
  assert.ok(bookingIds.every((id) => id === pendingHold.id), "replays must return the same booking id");
  assert.equal(await checkDatabaseReservation(confirmationEvent.id, "CONFIRMED"), 1);
  const keyReuseEvent = await createEvent(userA, 2, "key-reuse");
  const anotherHoldA = await createHold(userA, keyReuseEvent);
  const holdB = await createHold(userB, keyReuseEvent);
  assertStatus(anotherHoldA, 201, "create second hold for idempotency-key conflict");
  assertStatus(holdB, 201, "create another user's hold for key scope check");
  assertStatus(
    await confirm(userA, anotherHoldA.data.hold.id, key),
    409,
    "reuse one user's key for a different hold"
  );
  assertStatus(
    await confirm(userB, holdB.data.hold.id, key, true),
    200,
    "use the same key for a different user's hold via JSON body"
  );
  assertReconciled(await eventDetails(keyReuseEvent));
  assertStatus(
    await confirm(userA, pendingHold.id, `${key}-different`),
    409,
    "confirm with a different key"
  );
  assertStatus(
    await cancel(userB, pendingHold.id),
    403,
    "other user cancelling confirmed booking"
  );
  row = await pool.query(
    "SELECT status FROM reservations WHERE id = $1",
    [pendingHold.id]
  );
  assert.equal(row.rows[0].status, "CONFIRMED");
  assertReconciled(await eventDetails(confirmationEvent));
  console.log("G3 passed: five same-key confirms returned one booking; database has one confirmation.");
  console.log("G4 passed: other-user confirm/cancel attempts returned 403 without state changes.");

  const cancellationEvent = await createEvent(userC, 3, "cancellation");
  const unauthenticated = await api(`/api/events/${cancellationEvent.id}/holds`, {
    method: "POST",
    body: JSON.stringify({ seats: 1 })
  });
  assertStatus(unauthenticated, 401, "unauthenticated hold");
  assertReconciled(await eventDetails(cancellationEvent));
  for (const invalidSeats of [0, -2]) {
    assertStatus(
      await createHold(userC, cancellationEvent, invalidSeats),
      400,
      `hold with ${invalidSeats} seats`
    );
    assertReconciled(await eventDetails(cancellationEvent));
  }
  assertStatus(
    await createHold(userC, cancellationEvent, 4),
    400,
    "hold greater than total capacity"
  );
  assertReconciled(await eventDetails(cancellationEvent));
  const bookingHold = await createHold(userC, cancellationEvent, 2);
  assertStatus(bookingHold, 201, "create hold for cancellation test");
  const booking = await confirm(
    userC,
    bookingHold.data.hold.id,
    `cancel-${token}`,
    true
  );
  assertStatus(booking, 200, "confirm booking before cancellation");
  assertReconciled(await eventDetails(cancellationEvent));
  const cancellation = await cancel(userC, booking.data.booking.id);
  assertStatus(cancellation, 200, "cancel confirmed booking");
  assert.equal(cancellation.data.reservation?.status, "CANCELLED");
  const cancelledDetails = await eventDetails(cancellationEvent);
  assert.equal(cancelledDetails.available_seats, 3);
  assert.equal(cancelledDetails.active_held_seats, 0);
  assert.equal(cancelledDetails.confirmed_seats, 0);
  assertReconciled(cancelledDetails);
  assert.equal(await checkDatabaseReservation(cancellationEvent.id, "CANCELLED"), 1);
  assertStatus(
    await cancel(userC, booking.data.booking.id),
    409,
    "cancel already-cancelled reservation"
  );
  assertReconciled(await eventDetails(cancellationEvent));
  console.log("G5 passed: invalid holds were rejected; cancellation restored seats and reconciled.");

  if (
    process.env.TWILIO_ACCOUNT_SID ||
    process.env.TWILIO_AUTH_TOKEN ||
    process.env.TWILIO_PHONE_NUMBER
  ) {
    console.log("Checkout integration check skipped because SMS provider variables are configured.");
  } else {
    const checkoutEvent = await createEvent(userA, 2, "checkout", 1000);
    const checkoutHoldResult = await createHold(userB, checkoutEvent, 2);
    assertStatus(checkoutHoldResult, 201, "create hold for checkout metadata");
    const checkoutHold = checkoutHoldResult.data.hold;
    const bookingDetails = {
      contact_name: "GoThrill Checkout Explorer",
      contact_mobile: "+15551234567",
      contact_email: `checkout-${token}@example.test`,
      participants: ["Explorer One", "Explorer Two"],
      coupon_code: "THRILL10",
      payment_method: "UPI"
    };
    const checkoutPath = `/api/holds/${checkoutHold.id}/confirm`;
    const invalidParticipants = await api(checkoutPath, {
      method: "POST",
      headers: { cookie: userB.cookie, "Idempotency-Key": `checkout-${token}` },
      body: JSON.stringify({
        booking_details: { ...bookingDetails, participants: ["Explorer One"] }
      })
    });
    assertStatus(invalidParticipants, 400, "reject participant count that differs from seats");

    const invalidOffer = await api(checkoutPath, {
      method: "POST",
      headers: { cookie: userB.cookie, "Idempotency-Key": `checkout-${token}` },
      body: JSON.stringify({
        booking_details: { ...bookingDetails, coupon_code: "NOT-A-REAL-OFFER" }
      })
    });
    assertStatus(invalidOffer, 400, "reject an invalid promo without confirming the hold");
    const stillHeld = await pool.query(
      "SELECT status FROM reservations WHERE id = $1",
      [checkoutHold.id]
    );
    assert.equal(stillHeld.rows[0].status, "HELD");

    const checkout = await api(checkoutPath, {
      method: "POST",
      headers: { cookie: userB.cookie, "Idempotency-Key": `checkout-${token}` },
      body: JSON.stringify({ booking_details: bookingDetails })
    });
    assertStatus(checkout, 200, "confirm booking with checkout details");
    assert.equal(checkout.data.booking.seats, 2);
    assert.equal(checkout.data.booking.contact_name, bookingDetails.contact_name);
    assert.equal(checkout.data.booking.participants.length, 2);
    assert.equal(checkout.data.booking.coupon_code, "THRILL10");
    assert.equal(checkout.data.booking.discount_inr, 200);
    assert.equal(checkout.data.booking.payment_method, "UPI");
    assert.equal(checkout.data.sms.status, "NOT_CONFIGURED");
    assert.match(
      checkout.data.sms.message,
      /SMS gateway not configured in env/
    );
    const checkoutReplay = await api(checkoutPath, {
      method: "POST",
      headers: { cookie: userB.cookie, "Idempotency-Key": `checkout-${token}` },
      body: JSON.stringify({ booking_details: bookingDetails })
    });
    assertStatus(checkoutReplay, 200, "replay checkout confirmation idempotently");
    assert.equal(checkoutReplay.data.idempotent_replay, true);
    assert.equal(checkoutReplay.data.booking.id, checkout.data.booking.id);
    assertReconciled(await eventDetails(checkoutEvent));

    const fixedOfferEvent = await createEvent(userA, 2, "fixed-offer", 3550);
    const fixedOfferHold = await createHold(userB, fixedOfferEvent, 2);
    assertStatus(fixedOfferHold, 201, "create hold for fixed promo math");
    const fixedOffer = await api(`/api/holds/${fixedOfferHold.data.hold.id}/confirm`, {
      method: "POST",
      headers: { cookie: userB.cookie, "Idempotency-Key": `fixed-offer-${token}` },
      body: JSON.stringify({
        booking_details: {
          ...bookingDetails,
          coupon_code: "FIRSTADV50"
        }
      })
    });
    assertStatus(fixedOffer, 200, "confirm booking with fixed-value promo");
    assert.equal(fixedOffer.data.booking.discount_inr, 50);
    assert.equal(
      fixedOfferEvent.price_inr * fixedOffer.data.booking.seats -
        fixedOffer.data.booking.discount_inr,
      7050,
      "₹7,100 subtotal less FIRSTADV50 should display ₹7,050 payable"
    );
    assertReconciled(await eventDetails(fixedOfferEvent));
    console.log("Checkout passed: participant count, server-side promo, payment preference, SMS fallback, and replay.");
  }
  console.log("Reservation integration suite passed: G1-G5.");
}

async function cleanup() {
  if (!pool) return;
  const userIds = users.map((user) => user.id);
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await client.query(
      `DELETE FROM reservations
       WHERE user_id = ANY($1::UUID[])
          OR event_id IN (
            SELECT id FROM events
            WHERE title = ANY($2::TEXT[])
          )`,
      [userIds, eventTitles]
    );
    await client.query(
      `DELETE FROM events
       WHERE organizer_id = ANY($1::UUID[])
         AND title = ANY($2::TEXT[])`,
      [userIds, eventTitles]
    );
    await client.query("DELETE FROM users WHERE email = ANY($1::TEXT[])", [emails]);
    await client.query("COMMIT");
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Failed to roll back reservation test cleanup", rollbackError);
      }
    }
    console.error("Failed to clean up reservation test fixtures", error);
    process.exitCode = 1;
  } finally {
    client?.release();
    await pool.end();
  }
}

try {
  await run();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await cleanup();
}
