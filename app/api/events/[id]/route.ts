import { withTransaction } from "@/lib/db";
import { releaseExpiredHolds } from "@/lib/events";
import { isUuid, jsonError, reportServerError } from "@/lib/http";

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
                event.total_capacity, event.available_seats, event.starts_at, event.created_at,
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
         WHERE event.id = $1`,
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
