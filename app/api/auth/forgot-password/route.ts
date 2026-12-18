import { createHash, randomBytes } from "node:crypto";
import { query } from "@/lib/db";
import { readJsonObject } from "@/lib/http";

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const attempts = new Map<string, { count: number; expiresAt: number }>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || current.expiresAt <= now) {
    attempts.set(key, { count: 1, expiresAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  if (current.count >= RATE_LIMIT_MAX) return true;
  current.count += 1;
  return false;
}

function genericResponse(): Response {
  return Response.json({
    message:
      "If an account exists for that email, a password reset link has been sent."
  });
}

export async function POST(request: Request): Promise<Response> {
  const body = await readJsonObject(request);
  const email =
    typeof body?.email === "string"
      ? body.email.trim().toLowerCase()
      : "";
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ipKey = forwardedFor || "unknown";

  if (rateLimited(`ip:${ipKey}`) || (email && rateLimited(`email:${email}`))) {
    return genericResponse();
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return genericResponse();
  }

  try {
    const user = await query<{ id: string }>(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );
    let resetLink: string | null = null;

    if (user.rows[0]) {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      await query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, now() + INTERVAL '30 minutes')`,
        [user.rows[0].id, tokenHash]
      );

      const devLinkAllowed =
        process.env.NODE_ENV !== "production" &&
        !process.env.SMTP_HOST &&
        !process.env.RESEND_API_KEY;
      if (devLinkAllowed) {
        const url = new URL("/reset-password", request.url);
        url.searchParams.set("token", token);
        resetLink = url.toString();
        console.info("Development password reset link:", resetLink);
      }
    }

    const responseBody: Record<string, string> = {
      message:
        "If an account exists for that email, a password reset link has been sent."
    };
    if (
      process.env.NODE_ENV !== "production" &&
      !process.env.SMTP_HOST &&
      !process.env.RESEND_API_KEY
    ) {
      const url = new URL("/reset-password", request.url);
      url.searchParams.set(
        "token",
        resetLink ? new URL(resetLink).searchParams.get("token") ?? "" : "development-reset-token-not-issued"
      );
      responseBody.dev_reset_link = url.toString();
    }
    return Response.json(responseBody);
  } catch (error) {
    console.error("Password reset request failed", error);
    return genericResponse();
  }
}
