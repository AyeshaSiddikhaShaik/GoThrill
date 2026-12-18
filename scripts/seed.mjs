import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";

const { Pool } = pg;
const DEMO_EMAIL = "explorer@veil.example";
const DEMO_PASSWORD = "VeilExplorer2026!";
const legacySeedTitles = [
  "Submerged Light Cathedral",
  "Mirror Horizon Chamber",
  "Bioluminescent Tide Vault",
  "Zero-Gravity Sound Pavilion",
  "Prismatic Fog Sanctuary",
  "Obsidian Sky Observatory"
];

const experiences = [
  {
    title: "River Rafting",
    subtitle: "Whitewater rafting in the Himalayan foothills",
    description: "Follow the Ganges through the foothills, where mountain air and lively rapids turn a day on the water into a story worth retelling. Ask the local operator about the route, river conditions, included gear, and safety briefing before you book.",
    category: "River Rafting",
    venue: "Rishikesh",
    city: "Uttarakhand",
    capacity: 24,
    daysAhead: 12
  },
  {
    title: "Bungee Jumping",
    subtitle: "Take the leap in the Rishikesh valley",
    description: "Take a breath above the Rishikesh valley, then step into a freefall framed by rugged hills and open sky. Check the operator’s credentials, jump specifications, eligibility rules, and safety equipment before booking.",
    category: "Bungee Jumping",
    venue: "Shivpuri / Mohan Chatti",
    city: "Rishikesh",
    capacity: 18,
    daysAhead: 16
  },
  {
    title: "Ziplining",
    subtitle: "Fly across a Rajasthan landscape",
    description: "Clip in and sweep over Rajasthan’s rocky ridgelines, with wide desert-country views unfolding along the way. Confirm the course, operator, age and weight limits, and included safety gear before you go.",
    category: "Ziplining",
    venue: "Neemrana / Jodhpur",
    city: "Rajasthan",
    capacity: 20,
    daysAhead: 20
  },
  {
    title: "Scuba Diving",
    subtitle: "Explore the waters around Havelock Island",
    description: "Slip beneath the Andaman shallows and discover a quieter world of reefs, shifting light, and marine life. Ask the dive operator about the site, conditions, certification or beginner requirements, and included equipment.",
    category: "Scuba Diving",
    venue: "Havelock Island (Swaraj Dweep)",
    city: "Andaman",
    capacity: 16,
    daysAhead: 24
  },
  {
    title: "Paragliding",
    subtitle: "Take to the air above Bir Billing",
    description: "Catch the breeze above Bir’s pine-fringed valleys and watch the Himalayan foothills open beneath you. Flights depend on conditions; confirm your pilot’s credentials, weather plan, eligibility, and included equipment with the operator.",
    category: "Paragliding",
    venue: "Bir Billing",
    city: "Himachal Pradesh",
    capacity: 28,
    daysAhead: 29
  },
  {
    title: "ATV Ride",
    subtitle: "Ride the forest trails of Coorg",
    description: "Trade the road for a guided ride through Coorg’s green trails and rolling coffee-country scenery. Check the route, vehicle, age requirements, protective gear, and experience level with your operator.",
    category: "ATV Ride",
    venue: "Coorg (Kodagu)",
    city: "Karnataka",
    capacity: 14,
    daysAhead: 34
  },
  {
    title: "Tandem Skydiving",
    subtitle: "A tandem skydive experience near Mysuru",
    description: "Share the anticipation of the climb and the rush of a tandem freefall above the Mysuru landscape. Weather can shape the schedule; confirm the operator, instructor credentials, eligibility, and what your booking includes.",
    category: "Tandem Skydiving",
    venue: "Mysuru",
    city: "Karnataka",
    capacity: 12,
    daysAhead: 39
  },
  {
    title: "Cliff Jumping & Canyoning",
    subtitle: "Follow the water through Kolad's gorge",
    description: "Move with the water through Kolad’s rocky gorge, with canyon passages and optional jumps along the route. Conditions matter: ask about water levels, route difficulty, safety equipment, and the guide’s briefing before booking.",
    category: "Cliff Jumping & Canyoning",
    venue: "Kolad",
    city: "Maharashtra",
    capacity: 16,
    daysAhead: 44
  },
  {
    title: "Sea Kayaking",
    subtitle: "Paddle the coastline around Gokarna",
    description: "Paddle the Konkan coastline around Gokarna, past sea stacks and coves shaped by the open water. Check the route, sea conditions, operator, included kayak and safety equipment, and experience requirements.",
    category: "Sea Kayaking",
    venue: "Gokarna",
    city: "Karnataka",
    capacity: 14,
    daysAhead: 49
  },
  {
    title: "High-Altitude Ridge Trek",
    subtitle: "Walk the ridgelines above Manali",
    description: "Walk above the tree line on a Manali-area ridge, where changing mountain light rewards every steady step. Confirm the route, altitude, pace, weather plan, fitness requirements, and guide arrangements before setting out.",
    category: "High-Altitude Ridge Trek",
    venue: "Manali",
    city: "Himachal Pradesh",
    capacity: 18,
    daysAhead: 54
  }
];

function futureStart(daysAhead) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  date.setUTCHours(19, 0, 0, 0);
  return date;
}

function sessionStart(daysAhead, hour) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not configured. Copy .env.example to .env and set it.");
  process.exitCode = 1;
} else {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  let client;

  try {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    client = await pool.connect();
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [731942601]);

    const insertedUser = await client.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ('GoThrill Demo Explorer', $1, $2)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [DEMO_EMAIL, passwordHash]
    );
    const user = insertedUser.rows[0] ??
      (await client.query("SELECT id FROM users WHERE email = $1", [DEMO_EMAIL]))
        .rows[0];
    if (!user) throw new Error("Could not find or create the demo account");

    for (const experience of experiences) {
      const existing = await client.query(
        `SELECT id FROM events
         WHERE organizer_id = $1 AND title = $2
         FOR UPDATE`,
        [user.id, experience.title]
      );

      if (existing.rows[0]) {
        await client.query(
          `UPDATE events
           SET subtitle = $1, description = $2, category = $3, venue = $4, city = $5
           WHERE id = $6`,
          [
            experience.subtitle,
            experience.description,
            experience.category,
            experience.venue,
            experience.city,
            existing.rows[0].id
          ]
        );
      } else {
        await client.query(
          `INSERT INTO events
            (organizer_id, title, subtitle, description, category, venue, city,
             total_capacity, available_seats, starts_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9)`,
          [
            user.id,
            experience.title,
            experience.subtitle,
            experience.description,
            experience.category,
            experience.venue,
            experience.city,
            experience.capacity,
            futureStart(experience.daysAhead)
          ]
        );
      }

      const additionalSessions = [
        {
          title: `${experience.title} · Morning Session`,
          daysAhead: experience.daysAhead + 7,
          hour: 9,
          capacity: Math.max(6, Math.round(experience.capacity * 0.65))
        },
        {
          title: `${experience.title} · Afternoon Session`,
          daysAhead: experience.daysAhead + 14,
          hour: 15,
          capacity: Math.max(6, Math.round(experience.capacity * 0.75))
        }
      ];

      for (const session of additionalSessions) {
        const existingSession = await client.query(
          `SELECT id FROM events
           WHERE organizer_id = $1 AND title = $2
           FOR UPDATE`,
          [user.id, session.title]
        );
        if (existingSession.rows[0]) {
          await client.query(
            `UPDATE events
             SET subtitle = $1, description = $2, category = $3,
                 venue = $4, city = $5
             WHERE id = $6`,
            [
              experience.subtitle,
              experience.description,
              experience.category,
              experience.venue,
              experience.city,
              existingSession.rows[0].id
            ]
          );
          continue;
        }

        await client.query(
          `INSERT INTO events
            (organizer_id, title, subtitle, description, category, venue, city,
             total_capacity, available_seats, starts_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9)`,
          [
            user.id,
            session.title,
            experience.subtitle,
            experience.description,
            experience.category,
            experience.venue,
            experience.city,
            session.capacity,
            sessionStart(session.daysAhead, session.hour)
          ]
        );
      }
    }

    const legacyEvents = await client.query(
      `SELECT id, title FROM events
       WHERE title = ANY($1::text[])
       FOR UPDATE`,
      [legacySeedTitles]
    );
    let removedLegacyCount = 0;
    let preservedLegacyCount = 0;
    for (const legacyEvent of legacyEvents.rows) {
      const activeReservations = await client.query(
        `SELECT 1 FROM reservations
         WHERE event_id = $1
           AND (
             status = 'CONFIRMED'
             OR (status = 'HELD' AND expires_at > now())
           )
         LIMIT 1`,
        [legacyEvent.id]
      );
      if (activeReservations.rowCount === 0) {
        await client.query("DELETE FROM reservations WHERE event_id = $1", [legacyEvent.id]);
        await client.query("DELETE FROM events WHERE id = $1", [legacyEvent.id]);
        removedLegacyCount += 1;
      } else {
        preservedLegacyCount += 1;
      }
    }

    await client.query("COMMIT");
    console.log(`Seed complete: ${DEMO_EMAIL} and ${experiences.length} experiences.`);
    console.log("Existing event capacity, availability, start times, and reservations were preserved.");
    console.log(`Removed ${removedLegacyCount} legacy experience(s) without active bookings.`);
    console.log(`Preserved ${preservedLegacyCount} legacy experience(s) with active holds or confirmed bookings.`);
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Seed rollback failed", rollbackError);
      }
    }
    console.error("Seed failed:", error);
    process.exitCode = 1;
  } finally {
    client?.release();
    await pool.end();
  }
}
