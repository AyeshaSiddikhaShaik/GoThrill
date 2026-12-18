import { currentUserId } from "@/lib/auth";
import { query, withTransaction } from "@/lib/db";
import {
  calculateOffer,
  isPaymentMethod,
  validMobileNumber
} from "@/lib/booking";
import { priceForExperience } from "@/lib/experience";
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
import { sendBookingConfirmationSms } from "@/lib/sms";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return jsonError("Authentication required", 401);

  const { id: holdId } = await params;
  if (!isUuid(holdId)) return jsonError("Invalid hold id", 400);

  const body = await readJsonObject(request);
  const rawDetails = body?.booking_details;
  let bookingDetails: {
    contact_name: string;
    contact_mobile: string;
    contact_email: string;
    participants: string[];
    coupon_code: string;
    payment_method: "UPI" | "CARD" | "NET_BANKING" | "PAY_AT_BASE";
  } | null = null;
  if (rawDetails !== undefined) {
    if (!rawDetails || typeof rawDetails !== "object" || Array.isArray(rawDetails)) {
      return jsonError("booking_details must be an object", 400);
    }
    const details = rawDetails as Record<string, unknown>;
    const contactName =
      typeof details.contact_name === "string" ? details.contact_name.trim() : "";
    const contactMobile =
      typeof details.contact_mobile === "string" ? details.contact_mobile.trim() : "";
    const contactEmail =
      typeof details.contact_email === "string" ? details.contact_email.trim().toLowerCase() : "";
    const participants = details.participants;
    const couponCode =
      typeof details.coupon_code === "string" ? details.coupon_code.trim().toUpperCase() : "";
    if (!contactName || contactName.length > 120) {
      return jsonError("A primary contact name of at most 120 characters is required", 400);
    }
    if (!validMobileNumber(contactMobile)) {
      return jsonError("A valid contact mobile number is required", 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) || contactEmail.length > 254) {
      return jsonError("A valid contact email is required", 400);
    }
    if (
      !Array.isArray(participants) ||
      participants.some((participant) =>
        typeof participant !== "string" || !participant.trim() || participant.trim().length > 120
      )
    ) {
      return jsonError("Participant names must be non-empty and at most 120 characters", 400);
    }
    if (!isPaymentMethod(details.payment_method)) {
      return jsonError("A supported payment method is required", 400);
    }
    if (couponCode.length > 24) {
      return jsonError("Coupon code is too long", 400);
    }
    bookingDetails = {
      contact_name: contactName,
      contact_mobile: contactMobile,
      contact_email: contactEmail,
      participants: participants.map((participant) => String(participant).trim()),
      coupon_code: couponCode,
      payment_method: details.payment_method
    };
  }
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
        return { booking: previous.rows[0], replay: true as const, smsContext: null };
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
      if (bookingDetails && bookingDetails.participants.length !== reservation.seats) {
        throw new ReservationError(
          400,
          `Exactly ${reservation.seats} participant name${reservation.seats === 1 ? "" : "s"} required`
        );
      }

      if (reservation.status === "CONFIRMED") {
        if (reservation.idempotency_key !== idempotencyKey) {
          throw new ReservationError(
            409,
            "Hold was already confirmed with a different idempotency key"
          );
        }
        return { booking: reservation, replay: true as const, smsContext: null };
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

      const event = bookingDetails
        ? (await client.query<{
            title: string;
            category: string;
            price_inr: number | null;
            starts_at: string;
          }>(
            `SELECT title, category, price_inr, starts_at
             FROM events WHERE id = $1`,
            [reservation.event_id]
          )).rows[0]
        : null;
      if (bookingDetails && !event) {
        throw new ReservationError(404, "Session not found");
      }
      const price = event
        ? priceForExperience({
            title: event.title,
            category: event.category,
            price_inr: event.price_inr
          })
        : undefined;
      const subtotal = price === undefined ? 0 : price * reservation.seats;
      const offer = bookingDetails && event
        ? calculateOffer(bookingDetails.coupon_code, subtotal, event.starts_at)
        : null;
      if (offer?.error) throw new ReservationError(400, offer.error);

      const confirmed = bookingDetails
        ? await client.query(
            `UPDATE reservations
             SET status = 'CONFIRMED', idempotency_key = $2, confirmed_at = now(),
                 contact_name = $3, contact_mobile = $4, contact_email = $5,
                 participants = $6::jsonb, coupon_code = NULLIF($7, ''),
                 discount_inr = $8, payment_method = $9
             WHERE id = $1
             RETURNING *`,
            [
              holdId,
              idempotencyKey,
              bookingDetails.contact_name,
              bookingDetails.contact_mobile,
              bookingDetails.contact_email,
              JSON.stringify(bookingDetails.participants),
              bookingDetails.coupon_code,
              offer?.discount ?? 0,
              bookingDetails.payment_method
            ]
          )
        : await client.query(
            `UPDATE reservations
             SET status = 'CONFIRMED', idempotency_key = $2, confirmed_at = now()
             WHERE id = $1
             RETURNING *`,
            [holdId, idempotencyKey]
          );
      return {
        booking: confirmed.rows[0],
        replay: false as const,
        smsContext: event && bookingDetails
          ? {
              title: event.title,
              startsAt: event.starts_at,
              contactName: bookingDetails.contact_name,
              contactMobile: bookingDetails.contact_mobile
            }
          : null
      };
    });

    if ("expired" in result) return jsonError("Hold has expired", 410);
    let sms: { status: string; message: string } | null = null;
    if (!result.replay && bookingDetails && result.smsContext) {
      sms = await sendBookingConfirmationSms({
        to: result.smsContext.contactMobile,
        name: result.smsContext.contactName,
        eventTitle: result.smsContext.title,
        startsAt: result.smsContext.startsAt,
        seats: result.booking.seats,
        bookingId: result.booking.id
      });
      try {
        await query(
          "UPDATE reservations SET sms_status = $2 WHERE id = $1",
          [result.booking.id, sms.status]
        );
      } catch (error) {
        console.error("Could not save confirmation SMS status", error);
      }
      result.booking.sms_status = sms.status;
    } else if (result.replay && result.booking.sms_status) {
      sms = {
        status: result.booking.sms_status,
        message: result.booking.sms_status === "NOT_CONFIGURED"
          ? "SMS gateway not configured in env — confirmation message preview ready"
          : result.booking.sms_status === "SENT"
            ? "Confirmation SMS sent."
            : "SMS delivery could not be completed."
      };
    }
    return Response.json({
      booking: result.booking,
      idempotent_replay: result.replay,
      sms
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
