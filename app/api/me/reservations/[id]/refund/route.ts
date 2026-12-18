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
    const refund = await withTransaction(async (client) => {
      const reservation = await client.query<{
        id: string;
        event_id: string;
        status: string;
        refund_status: "NONE" | "ELIGIBLE" | "REQUESTED";
        refund_requested_at: string | null;
      }>(
        `SELECT id, event_id, status, refund_status, refund_requested_at
         FROM reservations
         WHERE id = $1 AND user_id = $2
         FOR UPDATE`,
        [reservationId, userId]
      );
      if (!reservation.rows[0]) {
        throw new ReservationError(404, "Reservation not found");
      }
      if (
        reservation.rows[0].status !== "CONFIRMED" &&
        !(
          reservation.rows[0].status === "CANCELLED" &&
          reservation.rows[0].refund_status !== "NONE"
        )
      ) {
        throw new ReservationError(409, "This booking cannot request a refund");
      }

      const event = await client.query<{ cancelled_at: string | null }>(
        `SELECT cancelled_at
         FROM events
         WHERE id = $1
         FOR UPDATE`,
        [reservation.rows[0].event_id]
      );
      if (!event.rows[0]?.cancelled_at) {
        throw new ReservationError(409, "This booking is not eligible for a refund");
      }
      if (reservation.rows[0].refund_status === "NONE") {
        throw new ReservationError(409, "This booking is not eligible for a refund");
      }
      if (reservation.rows[0].refund_status === "REQUESTED") {
        return { reservation: reservation.rows[0], alreadyRequested: true };
      }

      const updated = await client.query(
        `UPDATE reservations
         SET refund_status = 'REQUESTED', refund_requested_at = now()
         WHERE id = $1
         RETURNING id, event_id, status, refund_status, refund_requested_at`,
        [reservationId]
      );
      return { reservation: updated.rows[0], alreadyRequested: false };
    });

    return Response.json({
      refund: refund.reservation,
      already_requested: refund.alreadyRequested,
      message: "Refund request recorded. No payment transfer is processed by this demo."
    });
  } catch (error) {
    if (error instanceof ReservationError) {
      return jsonError(error.message, error.status);
    }
    return reportServerError("Refund request failed", error);
  }
}
