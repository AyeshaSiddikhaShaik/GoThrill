import bcrypt from "bcryptjs";
import {
  createSession,
  isAccountRole,
  setSessionCookie,
  type AccountRole
} from "@/lib/auth";
import { query } from "@/lib/db";
import { jsonError, readJsonObject, reportServerError } from "@/lib/http";

export async function POST(request: Request): Promise<Response> {
  const body = await readJsonObject(request);
  if (!body) return jsonError("Request body must be a JSON object", 400);

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (body.role !== undefined && !isAccountRole(body.role)) {
    return jsonError("role must be EXPLORER or ORGANIZER", 400);
  }
  const selectedRole: AccountRole | undefined = isAccountRole(body.role)
    ? body.role
    : undefined;
  if (!email || !password) {
    return jsonError("Email and password are required", 400);
  }

  try {
    const result = await query<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: AccountRole;
    }>(
      `SELECT id, name, email, password_hash, role
       FROM users
       WHERE email = $1`,
      [email]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return jsonError("Invalid email or password", 401);
    }
    if (selectedRole && selectedRole !== user.role) {
      return jsonError(
        `This account is registered as an ${user.role === "EXPLORER" ? "Adventure Explorer" : "Organizer"}. Choose that role to sign in.`,
        403
      );
    }

    const response = Response.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
    setSessionCookie(response, await createSession(user.id, user.role));
    return response;
  } catch (error) {
    return reportServerError("Login failed", error);
  }
}
