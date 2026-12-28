import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const token = request.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return response.status(401).json({ error: "Authentication required" });

  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  const authBaseUrl = process.env.NEON_AUTH_BASE_URL;
  const databaseUrl = process.env.DATABASE_URL_TEST;
  if (!jwksUrl || !authBaseUrl || !databaseUrl) {
    return response.status(503).json({ error: "NEON_AUTH_BASE_URL, NEON_AUTH_JWKS_URL e DATABASE_URL_TEST precisam estar configuradas no Preview." });
  }

  try {
    const jwks = createRemoteJWKSet(new URL(jwksUrl));
    const { payload } = await jwtVerify(token, jwks, { issuer: authBaseUrl });
    if (typeof payload.sub !== "string" || !payload.sub) {
      return response.status(401).json({ error: "Invalid user identity" });
    }

    const sql = neon(databaseUrl);
    const [access] = await sql`
      SELECT EXISTS (
        SELECT 1
        FROM public.app_admins
        WHERE user_id = ${payload.sub}
          AND is_active = TRUE
      ) AS is_admin
    `;
    if (!access?.is_admin) return response.status(403).json({ error: "Administrative access not granted" });

    return response.status(200).json({ isAdmin: true, userId: payload.sub });
  } catch (error) {
    console.error("[admin/me] validation failed", {
      name: error?.name || "UnknownError",
      code: error?.code || "NO_CODE"
    });
    if (
      error.code === "ERR_JWT_EXPIRED" ||
      error.code === "ERR_JWS_INVALID" ||
      error.code === "ERR_JWT_INVALID" ||
      error.code === "ERR_JWT_CLAIM_VALIDATION_FAILED"
    ) {
      return response.status(401).json({ error: "Invalid or expired session" });
    }
    return response.status(503).json({ error: "Could not validate administrative access" });
  }
}
