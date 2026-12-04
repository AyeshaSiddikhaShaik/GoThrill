import bcrypt from "bcryptjs";
import {
  createSession,
  isAccountRole,
  setSessionCookie,
  type AccountRole,
  validateSessionConfig
} from "@/lib/auth";
import { query } from "@/lib/db";
import { jsonError, readJsonObject, reportServerError } from "@/lib/http";

export async function POST(request: Request): Promise<Response> {
  const body = await readJsonObject(request);
  if (!body) return jsonError("Request body must be a JSON object", 400);

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (body.role !== undefined && !isAccountRole(body.role)) {
    return jsonError("role must be EXPLORER or ORGANIZER", 400);
  }
  // Keep the existing API smoke client compatible; the UI always submits an explicit role.
  const role: AccountRole = body.role === undefined ? "ORGANIZER" : body.role;

  if (!name || name.length > 120) {
    return jsonError("Name is required and must be at most 120 characters", 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return jsonError("A valid email address is required", 400);
  }
  if (
    password.length < 10 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return jsonError("Password must be at least 10 characters and at most 72 UTF-8 bytes", 400);
  }

  try {
    validateSessionConfig();
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await query<{
      id: string;
      name: string;
      email: string;
      role: AccountRole;
    }>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role`,
      [name, email, passwordHash, role]
    );
    const user = result.rows[0];
    const response = Response.json({ user }, { status: 201 });
    setSessionCookie(response, await createSession(user.id, user.role));
    return response;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return jsonError("An account with this email already exists", 409);
    }
    return reportServerError("Signup failed", error);
  }
}
