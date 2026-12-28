import { neon } from "@neondatabase/serverless";
import { auth } from "../../src/server/auth.js";

function toHeaders(source) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(source || {})) {
    if (Array.isArray(value)) headers.set(key, value.join(", "));
    else if (value !== undefined) headers.set(key, String(value));
  }
  return headers;
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const databaseUrl = process.env.DATABASE_URL_TEST || process.env.DATABASE_URL_AUTH;
  if (!databaseUrl) return response.status(503).json({ error: "Database is not configured." });

  try {
    const session = await auth.api.getSession({ headers: toHeaders(request.headers) });
    if (!session?.user) return response.status(401).json({ error: "Authentication required" });
    if (session.user.twoFactorEnabled !== true) {
      return response.status(403).json({ error: "Two-factor authentication is not enabled for this account." });
    }

    const sql = neon(databaseUrl);
    const [access] = await sql`
      SELECT EXISTS (
        SELECT 1 FROM public.app_admins
        WHERE user_id = ${session.user.id} AND is_active = TRUE
      ) AS is_admin
    `;
    if (!access?.is_admin) return response.status(403).json({ error: "Administrative access not granted" });

    return response.status(200).json({
      isAdmin: true,
      userId: session.user.id,
      email: session.user.email
    });
  } catch (error) {
    console.error("[admin/me] session validation failed", {
      name: error?.name || "UnknownError",
      code: error?.code || "NO_CODE"
    });
    return response.status(503).json({ error: "Could not validate administrative access" });
  }
}
