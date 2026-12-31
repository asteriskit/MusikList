import { auth, pool } from "./auth.js";

function toHeaders(source) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(source || {})) {
    if (Array.isArray(value)) headers.set(key, value.join(", "));
    else if (value !== undefined) headers.set(key, String(value));
  }
  return headers;
}

function diagnosticRoute(pathname) {
  if (pathname.endsWith("/reset-password")) return "reset-password";
  if (pathname.endsWith("/sign-in/email")) return "sign-in-email";
  if (pathname.endsWith("/two-factor/send-otp")) return "two-factor-send-otp";
  if (pathname.endsWith("/two-factor/verify-otp")) return "two-factor-verify-otp";
  return null;
}

async function getDatabaseIdentity() {
  const { rows } = await pool.query(`
    SELECT
      current_database() AS database,
      current_schema() AS current_schema,
      current_user AS db_role,
      current_setting('search_path') AS search_path,
      (to_regclass('musiklist_auth.account') IS NOT NULL) AS auth_account_table_exists
  `);
  return rows[0];
}

function getErrorCode(payload) {
  try {
    const parsed = JSON.parse(payload);
    return parsed?.error?.code || parsed?.code || null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  let route = null;
  try {
    const url = new URL(req.url, `https://${req.headers.host || "localhost"}`);
    route = diagnosticRoute(url.pathname);
    const headers = toHeaders(req.headers);
    let body;
    if (req.method !== "GET" && req.method !== "HEAD") {
      body = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }

    // Log only connection metadata. Never log credentials, OTPs, cookies, or tokens.
    if (route) {
      try {
        console.info("[auth-diagnostic] request", {
          route,
          method: req.method,
          host: url.host,
          database: await getDatabaseIdentity()
        });
      } catch (diagnosticError) {
        console.error("[auth-diagnostic] database identity unavailable", {
          route,
          errorName: diagnosticError?.name || "UnknownError"
        });
      }
    }

    const request = new Request(url, { method: req.method, headers, body });
    const response = await auth.handler(request);
    const payload = await response.text();

    if (route) {
      console.info("[auth-diagnostic] response", {
        route,
        status: response.status,
        ok: response.ok,
        errorCode: getErrorCode(payload)
      });
    }

    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "set-cookie") res.setHeader(key, value);
    });
    let cookies = response.headers.getSetCookie?.();
    if (!cookies?.length) {
      const cookieHeader = response.headers.get("set-cookie");
      if (cookieHeader) cookies = [cookieHeader];
    }
    if (cookies?.length) res.setHeader("Set-Cookie", cookies);
    if (route === "two-factor-verify-otp") {
      console.info("[auth-diagnostic] session cookie result", {
        setCookieCount: cookies?.length || 0,
        cookieNames: (cookies || []).map(cookie => cookie.split("=", 1)[0])
      });
    }
    return res.end(payload);
  } catch (error) {
    console.error("[auth-handler] request failed", {
      route,
      name: error?.name || "UnknownError",
      message: error?.message || "unknown"
    });
    return res.status(500).json({ error: "Authentication service unavailable." });
  }
}
