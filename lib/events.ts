import type { PoolClient } from "pg";

export async function releaseExpiredHolds(
  client: PoolClient,
  eventId?: string
): Promise<void> {
  await client.query(`
    WITH expired AS (
      UPDATE reservations
      SET status = 'EXPIRED'
      WHERE status = 'HELD'
        AND expires_at <= now()
        AND ($1::UUID IS NULL OR event_id = $1)
      RETURNING event_id, seats
    ),
    released AS (
      SELECT event_id, SUM(seats)::INTEGER AS seats
      FROM expired
      GROUP BY event_id
    )
    UPDATE events AS event
    SET available_seats = event.available_seats + released.seats
    FROM released
    WHERE event.id = released.event_id
  `, [eventId ?? null]);
}
