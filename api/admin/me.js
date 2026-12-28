import { auth, pool } from "../../src/server/auth.js";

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

  try {
    const session = await auth.api.getSession({ headers: toHeaders(request.headers) });
    console.info("[admin/me] session check", {
      cookiePresent: Boolean(request.headers.cookie),
      sessionFound: Boolean(session),
      userFound: Boolean(session?.user),
      twoFactorEnabled: session?.user?.twoFactorEnabled === true
    });
    if (!session?.user) return response.status(401).json({ error: "Authentication required" });
    if (session.user.twoFactorEnabled !== true) {
      return response.status(403).json({ error: "Two-factor authentication is not enabled for this account." });
    }

    const access = await pool.query(
      "SELECT EXISTS (SELECT 1 FROM public.app_admins WHERE user_id = $1 AND is_active = TRUE) AS is_admin",
      [session.user.id]
    );
    if (!access.rows[0]?.is_admin) {
      return response.status(403).json({ error: "Administrative access not granted" });
    }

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
