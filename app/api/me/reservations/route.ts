import { currentUserId } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import { releaseExpiredHolds } from "@/lib/events";
import { jsonError, reportServerError } from "@/lib/http";

export async function GET(): Promise<Response> {
  try {
    const userId = await currentUserId();
    if (!userId) return jsonError("Authentication required", 401);

    const reservations = await withTransaction(async (client) => {
      await releaseExpiredHolds(client);
      const result = await client.query(
        `SELECT reservation.id, reservation.event_id, reservation.user_id,
                reservation.seats, reservation.status, reservation.expires_at,
                reservation.idempotency_key, reservation.created_at,
                reservation.confirmed_at, reservation.refund_status,
                reservation.refund_requested_at, reservation.contact_name,
                reservation.contact_mobile, reservation.contact_email,
                reservation.participants, reservation.coupon_code,
                reservation.discount_inr, reservation.payment_method,
                reservation.sms_status, event.price_inr,
                event.cancelled_at AS event_cancelled_at,
                event.title, event.subtitle,
                event.description, event.category, event.venue, event.city,
                event.starts_at
         FROM reservations AS reservation
         JOIN events AS event ON event.id = reservation.event_id
         WHERE reservation.user_id = $1
         ORDER BY reservation.created_at DESC`,
        [userId]
      );
      return result.rows;
    });
    return Response.json({ reservations });
  } catch (error) {
    return reportServerError("Reservation listing failed", error);
  }
}
