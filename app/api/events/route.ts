import { currentUserId, currentUserRole } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import { releaseExpiredHolds } from "@/lib/events";
import { jsonError, readJsonObject, reportServerError } from "@/lib/http";

export async function POST(request: Request): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return jsonError("Authentication required", 401);
  if ((await currentUserRole()) !== "ORGANIZER") {
    return jsonError("Organizer access required", 403);
  }

  const body = await readJsonObject(request);
  if (!body) return jsonError("Request body must be a JSON object", 400);

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const subtitle = typeof body.subtitle === "string" ? body.subtitle.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const venue =
    typeof body.venue === "string" && body.venue.trim()
      ? body.venue.trim()
      : "VEIL Studio";
  const city =
    typeof body.city === "string" && body.city.trim()
      ? body.city.trim()
      : "New York";
  const startsAt = typeof body.starts_at === "string" ? new Date(body.starts_at) : null;
  const capacity = body.total_capacity;
  let priceInr: number | null = null;
  if (body.price_inr !== undefined && body.price_inr !== null) {
    if (
      typeof body.price_inr !== "number" ||
      !Number.isInteger(body.price_inr) ||
      body.price_inr < 0
    ) {
      return jsonError("price_inr must be a non-negative integer", 400);
    }
    priceInr = body.price_inr;
  }

  if (!title || title.length > 120) {
    return jsonError("Title is required and must be at most 120 characters", 400);
  }
  if (!subtitle || subtitle.length > 240) {
    return jsonError("Subtitle is required and must be at most 240 characters", 400);
  }
  if (description.length > 2000) {
    return jsonError("Description must be at most 2000 characters", 400);
  }
  if (!category || category.length > 80) {
    return jsonError("Category is required and must be at most 80 characters", 400);
  }
  if (venue.length > 160 || city.length > 120) {
    return jsonError("Venue or city exceeds its maximum length", 400);
  }
  if (
    typeof capacity !== "number" ||
    !Number.isInteger(capacity) ||
    capacity <= 0
  ) {
    return jsonError("total_capacity must be an integer greater than zero", 400);
  }
  if (!startsAt || Number.isNaN(startsAt.getTime())) {
    return jsonError("starts_at must be a valid date-time", 400);
  }

  try {
    const result = await withTransaction((client) =>
      client.query(
        `INSERT INTO events
          (organizer_id, title, subtitle, description, category, venue, city,
           total_capacity, available_seats, price_inr, starts_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9, $10)
         RETURNING id, organizer_id, title, subtitle, description, category,
                   venue, city, total_capacity, available_seats, price_inr,
                   starts_at, created_at`,
        [
          userId,
          title,
          subtitle,
          description,
          category,
          venue,
          city,
          capacity,
          priceInr,
          startsAt.toISOString()
        ]
      )
    );
    return Response.json({ event: result.rows[0] }, { status: 201 });
  } catch (error) {
    return reportServerError("Event creation failed", error);
  }
}

export async function GET(): Promise<Response> {
  try {
    const events = await withTransaction(async (client) => {
      await releaseExpiredHolds(client);
      const result = await client.query(
        `SELECT id, organizer_id, title, subtitle, description, category,
                venue, city, total_capacity, available_seats, price_inr,
                starts_at, created_at
         FROM events
        WHERE cancelled_at IS NULL
         ORDER BY starts_at ASC`
      );
      return result.rows;
    });
    return Response.json({ events });
  } catch (error) {
    return reportServerError("Event listing failed", error);
  }
}
