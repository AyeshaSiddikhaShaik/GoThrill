import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";

const { Pool } = pg;
const DEMO_EMAIL = "explorer@veil.example";
const DEMO_PASSWORD = "VeilExplorer2026!";

const experiences = [
  {
    title: "Submerged Light Cathedral",
    subtitle: "A slow descent into liquid radiance",
    description:
      "Walk beneath suspended planes of blue light as they ripple like water across a vaulted, silent room.",
    category: "Light installation",
    venue: "The Serein Hall",
    city: "Reykjavik",
    capacity: 24,
    daysAhead: 12
  },
  {
    title: "Mirror Horizon Chamber",
    subtitle: "Where the room forgets its edges",
    description:
      "A mirrored horizon folds one quiet chamber into an endless dusk of silver, indigo, and reflected stars.",
    category: "Spatial installation",
    venue: "North Glass Annex",
    city: "Copenhagen",
    capacity: 18,
    daysAhead: 16
  },
  {
    title: "Bioluminescent Tide Vault",
    subtitle: "Follow the glow beneath the surface",
    description:
      "Soft, living color gathers and disperses around you in an imagined underwater passage shaped by sound.",
    category: "Sensory environment",
    venue: "Tidal Works",
    city: "Lisbon",
    capacity: 20,
    daysAhead: 20
  },
  {
    title: "Zero-Gravity Sound Pavilion",
    subtitle: "A listening room with no fixed centre",
    description:
      "Low resonant tones travel through a ring of suspended light, turning stillness into a place you can inhabit.",
    category: "Acoustic installation",
    venue: "Orbit House",
    city: "Helsinki",
    capacity: 16,
    daysAhead: 24
  },
  {
    title: "Prismatic Fog Sanctuary",
    subtitle: "A garden made entirely of light",
    description:
      "Enter a fine veil of luminous mist where color shifts with every step and the outside world falls away.",
    category: "Light installation",
    venue: "Glasshouse No. 4",
    city: "Kyoto",
    capacity: 28,
    daysAhead: 29
  },
  {
    title: "Obsidian Sky Observatory",
    subtitle: "Look up into an invented night",
    description:
      "A dark reflecting floor meets a canopy of drifting constellations in this intimate, dreamlike observatory.",
    category: "Spatial installation",
    venue: "The Meridian Foundry",
    city: "Marrakech",
    capacity: 14,
    daysAhead: 34
  }
];

function futureStart(daysAhead) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  date.setUTCHours(19, 0, 0, 0);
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
       VALUES ('VEIL Demo Explorer', $1, $2)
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
        continue;
      }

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

    await client.query("COMMIT");
    console.log(`Seed complete: ${DEMO_EMAIL} and ${experiences.length} experiences.`);
    console.log("Existing event capacity, availability, start times, and reservations were preserved.");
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
