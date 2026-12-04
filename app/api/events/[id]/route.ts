import { withTransaction } from "@/lib/db";
import { currentUserId } from "@/lib/auth";
import { releaseExpiredHolds } from "@/lib/events";
import { isUuid, jsonError, reportServerError } from "@/lib/http";
import { ReservationError } from "@/lib/reservations";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid event id", 400);

  try {
    const event = await withTransaction(async (client) => {
      await releaseExpiredHolds(client);
      const result = await client.query(
        `SELECT event.id, event.organizer_id, event.title, event.subtitle,
                event.description, event.category, event.venue, event.city,
                event.total_capacity, event.available_seats, event.price_inr,
                event.starts_at, event.created_at,
                counts.active_held_seats,
                counts.confirmed_seats,
                counts.active_held_seats AS active_holds,
                counts.confirmed_seats AS confirmed_bookings
         FROM events AS event
         CROSS JOIN LATERAL (
           SELECT
             COALESCE(SUM(reservation.seats) FILTER (
               WHERE reservation.status = 'HELD'
                 AND reservation.expires_at > now()
             ), 0)::INTEGER AS active_held_seats,
             COALESCE(SUM(reservation.seats) FILTER (
               WHERE reservation.status = 'CONFIRMED'
             ), 0)::INTEGER AS confirmed_seats
           FROM reservations AS reservation
           WHERE reservation.event_id = event.id
         ) AS counts
         WHERE event.id = $1
           AND event.cancelled_at IS NULL`,
        [id]
      );
      return result.rows[0];
    });

    if (!event) return jsonError("Event not found", 404);
    return Response.json({ event });
  } catch (error) {
    return reportServerError("Event lookup failed", error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return jsonError("Authentication required", 401);

  const { id: eventId } = await params;
  if (!isUuid(eventId)) return jsonError("Invalid event id", 400);

  try {
    const result = await withTransaction(async (client) => {
      const account = await client.query<{ role: string }>(
        "SELECT role FROM users WHERE id = $1",
        [userId]
      );
      if (account.rows[0]?.role !== "ORGANIZER") {
        throw new ReservationError(403, "Organizer access required");
      }

      const initialEvent = await client.query<{ organizer_id: string }>(
        "SELECT organizer_id FROM events WHERE id = $1",
        [eventId]
      );
      if (!initialEvent.rows[0]) {
        throw new ReservationError(404, "Event not found");
      }
      if (initialEvent.rows[0].organizer_id !== userId) {
        throw new ReservationError(403, "You do not own this session");
      }

      await releaseExpiredHolds(client, eventId);
      await client.query(
        `SELECT id
         FROM reservations
         WHERE event_id = $1
         ORDER BY id
         FOR UPDATE`,
        [eventId]
      );

      const event = await client.query<{
        organizer_id: string;
        cancelled_at: string | null;
      }>(
        `SELECT organizer_id, cancelled_at
         FROM events
         WHERE id = $1
         FOR UPDATE`,
        [eventId]
      );
      if (!event.rows[0]) throw new ReservationError(404, "Event not found");
      if (event.rows[0].organizer_id !== userId) {
        throw new ReservationError(403, "You do not own this session");
      }
      if (event.rows[0].cancelled_at) {
        return { alreadyCancelled: true, releasedSeats: 0, eligibleBookings: 0 };
      }

      const cancelledHolds = await client.query<{ seats: number }>(
        `UPDATE reservations
         SET status = 'CANCELLED'
         WHERE event_id = $1 AND status = 'HELD'
         RETURNING seats`,
        [eventId]
      );
      const releasedSeats = cancelledHolds.rows.reduce(
        (total, reservation) => total + reservation.seats,
        0
      );
      const eligibleBookings = await client.query(
        `UPDATE reservations
         SET refund_status = 'ELIGIBLE'
         WHERE event_id = $1
           AND status = 'CONFIRMED'
           AND refund_status = 'NONE'
         RETURNING id`,
        [eventId]
      );
      await client.query(
        `UPDATE events
         SET available_seats = available_seats + $2,
             cancelled_at = now()
         WHERE id = $1`,
        [eventId, releasedSeats]
      );

      return {
        alreadyCancelled: false,
        releasedSeats,
        eligibleBookings: eligibleBookings.rowCount ?? 0
      };
    });

    return Response.json({
      cancelled: true,
      already_cancelled: result.alreadyCancelled,
      released_seats: result.releasedSeats,
      refund_eligible_bookings: result.eligibleBookings
    });
  } catch (error) {
    if (error instanceof ReservationError) {
      return jsonError(error.message, error.status);
    }
    return reportServerError("Session cancellation failed", error);
  }
}
