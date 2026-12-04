import { currentUserId } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import { releaseExpiredHolds } from "@/lib/events";
import {
  isUuid,
  jsonError,
  readJsonObject,
  reportServerError
} from "@/lib/http";
import { getHoldTtlSeconds, ReservationError } from "@/lib/reservations";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return jsonError("Authentication required", 401);

  const { id: eventId } = await params;
  if (!isUuid(eventId)) return jsonError("Invalid event id", 400);

  const body = await readJsonObject(request);
  if (!body) return jsonError("Request body must be a JSON object", 400);

  const seats = body.seats;
  if (typeof seats !== "number" || !Number.isInteger(seats) || seats < 1) {
    return jsonError("seats must be a positive integer", 400);
  }

  try {
    const ttlSeconds = getHoldTtlSeconds();
    const hold = await withTransaction(async (client) => {
      const event = await client.query<{
        total_capacity: number;
        cancelled_at: string | null;
      }>(
        "SELECT total_capacity, cancelled_at FROM events WHERE id = $1",
        [eventId]
      );
      if (!event.rows[0]) throw new ReservationError(404, "Event not found");
      if (event.rows[0].cancelled_at) {
        throw new ReservationError(410, "This session has been cancelled");
      }
      if (seats > event.rows[0].total_capacity) {
        throw new ReservationError(400, "seats cannot exceed total_capacity");
      }

      await releaseExpiredHolds(client, eventId);

      const inventory = await client.query(
        `UPDATE events
         SET available_seats = available_seats - $1
        WHERE id = $2
          AND cancelled_at IS NULL
          AND available_seats >= $1
         RETURNING id`,
        [seats, eventId]
      );
      if (inventory.rowCount === 0) {
        const currentEvent = await client.query<{ cancelled_at: string | null }>(
         "SELECT cancelled_at FROM events WHERE id = $1",
          [eventId]
        );
        if (!currentEvent.rows[0]) throw new ReservationError(404, "Event not found");
        if (currentEvent.rows[0].cancelled_at) {
         throw new ReservationError(410, "This session has been cancelled");
        }
        throw new ReservationError(409, "Not enough seats available");
      }

      const result = await client.query(
        `INSERT INTO reservations (event_id, user_id, seats, status, expires_at)
         VALUES ($1, $2, $3, 'HELD', now() + ($4::INTEGER * INTERVAL '1 second'))
         RETURNING *`,
        [eventId, userId, seats, ttlSeconds]
      );
      return result.rows[0];
    });

    return Response.json(
      { hold, expires_at: hold.expires_at, ttl_seconds: ttlSeconds },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ReservationError) {
      return jsonError(error.message, error.status);
    }
    return reportServerError("Hold creation failed", error);
  }
}
