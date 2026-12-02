import { clearSessionCookie } from "@/lib/auth";

export async function POST(): Promise<Response> {
  const response = Response.json({ success: true });
  clearSessionCookie(response);
  return response;
}
