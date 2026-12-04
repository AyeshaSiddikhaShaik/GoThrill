import { currentUserId } from "@/lib/auth";
import { query } from "@/lib/db";
import { jsonError, reportServerError } from "@/lib/http";

export async function GET(): Promise<Response> {
  try {
    const userId = await currentUserId();
    if (!userId) return jsonError("Authentication required", 401);

    const result = await query<{
      id: string;
      name: string;
      email: string;
      role: "EXPLORER" | "ORGANIZER";
    }>(
      "SELECT id, name, email, role FROM users WHERE id = $1",
      [userId]
    );
    if (!result.rows[0]) return jsonError("Authentication required", 401);
    return Response.json({ user: result.rows[0] });
  } catch (error) {
    return reportServerError("Current user lookup failed", error);
  }
}
