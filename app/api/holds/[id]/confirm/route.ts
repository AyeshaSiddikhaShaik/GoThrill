import { currentUserId } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import {
  isUuid,
  jsonError,
  readJsonObject,
  reportServerError
} from "@/lib/http";
import {
  isUniqueViolation,
  ReservationError
} from "@/lib/reservations";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return jsonError("Authentication required", 401);

  const { id: holdId } = await params;
  if (!isUuid(holdId)) return jsonError("Invalid hold id", 400);

  const body = await readJsonObject(request);
  const idempotencyKey =
    request.headers.get("Idempotency-Key")?.trim() ||
    (typeof body?.idempotency_key === "string"
      ? body.idempotency_key.trim()
      : "");
  if (!idempotencyKey) {
    return jsonError("A non-empty idempotency key is required", 400);
  }

  try {
    const result = await withTransaction(async (client) => {
      const previous = await client.query(
        `SELECT * FROM reservations
         WHERE user_id = $1 AND idempotency_key = $2 AND status = 'CONFIRMED'`,
        [userId, idempotencyKey]
      );
      if (previous.rows[0]) {
        if (previous.rows[0].id !== holdId) {
          throw new ReservationError(
            409,
            "Idempotency key was already used for a different hold"
          );
        }
        return { booking: previous.rows[0], replay: true as const };
      }

      const locked = await client.query(
        `SELECT reservation.*, now() AS db_now
         FROM reservations AS reservation
         WHERE reservation.id = $1
         FOR UPDATE`,
        [holdId]
      );
      const reservation = locked.rows[0];
      if (!reservation) throw new ReservationError(404, "Hold not found");
      if (reservation.user_id !== userId) {
        throw new ReservationError(403, "You do not own this hold");
      }

      if (reservation.status === "CONFIRMED") {
        if (reservation.idempotency_key !== idempotencyKey) {
          throw new ReservationError(
            409,
            "Hold was already confirmed with a different idempotency key"
          );
        }
        return { booking: reservation, replay: true as const };
      }
      if (reservation.status === "CANCELLED") {
        throw new ReservationError(409, "Cancelled holds cannot be confirmed");
      }

      const expired =
        reservation.status === "EXPIRED" ||
        new Date(reservation.expires_at).getTime() <=
          new Date(reservation.db_now).getTime();
      if (expired) {
        if (reservation.status === "HELD") {
          const expiredHold = await client.query(
            `UPDATE reservations
             SET status = 'EXPIRED'
             WHERE id = $1 AND status = 'HELD'
             RETURNING event_id, seats`,
            [holdId]
          );
          if (expiredHold.rows[0]) {
            await client.query(
              `UPDATE events
               SET available_seats = available_seats + $1
               WHERE id = $2`,
              [expiredHold.rows[0].seats, expiredHold.rows[0].event_id]
            );
          }
        }
        return { expired: true as const };
      }

      const confirmed = await client.query(
        `UPDATE reservations
         SET status = 'CONFIRMED', idempotency_key = $2, confirmed_at = now()
         WHERE id = $1
         RETURNING *`,
        [holdId, idempotencyKey]
      );
      return { booking: confirmed.rows[0], replay: false as const };
    });

    if ("expired" in result) return jsonError("Hold has expired", 410);
    return Response.json({
      booking: result.booking,
      idempotent_replay: result.replay
    });
  } catch (error) {
    if (error instanceof ReservationError) {
      return jsonError(error.message, error.status);
    }
    if (isUniqueViolation(error)) {
      return jsonError("Idempotency key was already used", 409);
    }
    return reportServerError("Hold confirmation failed", error);
  }
}
