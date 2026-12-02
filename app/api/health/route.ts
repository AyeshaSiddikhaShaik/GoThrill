import { query } from "@/lib/db";

export async function GET(): Promise<Response> {
  try {
    await query("SELECT 1");
    return Response.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Health check database query failed", error);
    return Response.json(
      { status: "error", database: "unavailable" },
      { status: 503 }
    );
  }
}
