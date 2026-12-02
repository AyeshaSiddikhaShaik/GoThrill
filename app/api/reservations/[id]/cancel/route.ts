import { currentUserId } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import { isUuid, jsonError, reportServerError } from "@/lib/http";
import { ReservationError } from "@/lib/reservations";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return jsonError("Authentication required", 401);

  const { id: reservationId } = await params;
  if (!isUuid(reservationId)) return jsonError("Invalid reservation id", 400);

  try {
    const result = await withTransaction(async (client) => {
      const locked = await client.query(
        `SELECT reservation.*, now() AS db_now
         FROM reservations AS reservation
         WHERE reservation.id = $1
         FOR UPDATE`,
        [reservationId]
      );
      const reservation = locked.rows[0];
      if (!reservation) {
        throw new ReservationError(404, "Reservation not found");
      }
      if (reservation.user_id !== userId) {
        throw new ReservationError(403, "You do not own this reservation");
      }
      if (
        reservation.status === "CANCELLED" ||
        reservation.status === "EXPIRED"
      ) {
        throw new ReservationError(409, "Reservation is already inactive");
      }

      const holdExpired =
        reservation.status === "HELD" &&
        new Date(reservation.expires_at).getTime() <=
          new Date(reservation.db_now).getTime();
      if (holdExpired) {
        const expiredHold = await client.query(
          `UPDATE reservations
           SET status = 'EXPIRED'
           WHERE id = $1 AND status = 'HELD'
           RETURNING event_id, seats`,
          [reservationId]
        );
        if (expiredHold.rows[0]) {
          await client.query(
            `UPDATE events
             SET available_seats = available_seats + $1
             WHERE id = $2`,
            [expiredHold.rows[0].seats, expiredHold.rows[0].event_id]
          );
        }
        return { expired: true as const };
      }

      const cancelled = await client.query(
        `UPDATE reservations
         SET status = 'CANCELLED'
         WHERE id = $1
         RETURNING id, event_id, user_id, seats, status, expires_at,
                   idempotency_key, created_at, confirmed_at`,
        [reservationId]
      );
      await client.query(
        `UPDATE events
         SET available_seats = available_seats + $1
         WHERE id = $2`,
        [cancelled.rows[0].seats, cancelled.rows[0].event_id]
      );
      return { reservation: cancelled.rows[0] };
    });

    if ("expired" in result) return jsonError("Hold already expired", 410);
    return Response.json(result);
  } catch (error) {
    if (error instanceof ReservationError) {
      return jsonError(error.message, error.status);
    }
    return reportServerError("Reservation cancellation failed", error);
  }
}
