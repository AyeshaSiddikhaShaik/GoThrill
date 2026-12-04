import "dotenv/config";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const schemaPath = fileURLToPath(new URL("../db/schema.sql", import.meta.url));

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not configured. Copy .env.example to .env and set it.");
  process.exitCode = 1;
} else {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  let client;
  let transactionStarted = false;
  try {
    client = await pool.connect();
    const schema = await readFile(schemaPath, "utf8");
    await client.query("BEGIN");
    transactionStarted = true;
    await client.query(schema);
    await client.query("COMMIT");
    transactionStarted = false;
    console.log("Database schema applied successfully.");
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Schema rollback failed:", rollbackError);
      }
    }
    console.error("Failed to apply database schema:", error);
    process.exitCode = 1;
  } finally {
    client?.release();
    await pool.end();
  }
}
