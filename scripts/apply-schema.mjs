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
  try {
    const schema = await readFile(schemaPath, "utf8");
    await pool.query(schema);
    console.log("Database schema applied successfully.");
  } catch (error) {
    console.error("Failed to apply database schema:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
