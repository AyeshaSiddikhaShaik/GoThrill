import { createHash } from "node:crypto";
import { clearSessionCookie, hashPassword } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import { jsonError, readJsonObject, reportServerError } from "@/lib/http";

export async function POST(request: Request): Promise<Response> {
  const body = await readJsonObject(request);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!token) return jsonError("A valid reset token is required", 400);
  if (
    password.length < 10 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return jsonError(
      "Password must be at least 10 characters and at most 72 UTF-8 bytes",
      400
    );
  }

  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const passwordHash = await hashPassword(password);

    await withTransaction(async (client) => {
      const resetToken = await client.query<{ id: string; user_id: string }>(
        `SELECT id, user_id
         FROM password_reset_tokens
         WHERE token_hash = $1
           AND used_at IS NULL
           AND expires_at > NOW()
         FOR UPDATE`,
        [tokenHash]
      );
      if (!resetToken.rows[0]) {
        throw new Error("INVALID_RESET_TOKEN");
      }

      const user = await client.query<{ id: string }>(
        "SELECT id FROM users WHERE id = $1 FOR UPDATE",
        [resetToken.rows[0].user_id]
      );
      if (!user.rows[0]) {
        throw new Error("INVALID_RESET_TOKEN");
      }

      await client.query(
        "UPDATE users SET password_hash = $2 WHERE id = $1",
        [resetToken.rows[0].user_id, passwordHash]
      );
      await client.query(
        "UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1",
        [resetToken.rows[0].id]
      );
    });

    const response = Response.json({
      message: "Password reset successfully. Sign in with your new password."
    });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RESET_TOKEN") {
      return jsonError("Reset link is invalid or has expired", 400);
    }
    return reportServerError("Password reset failed", error);
  }
}
