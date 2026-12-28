import { auth } from "../../src/server/auth.js";

function toHeaders(source) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(source || {})) {
    if (Array.isArray(value)) headers.set(key, value.join(", "));
    else if (value !== undefined) headers.set(key, String(value));
  }
  return headers;
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, `https://${req.headers.host || "localhost"}`);
    const headers = toHeaders(req.headers);
    let body;
    if (req.method !== "GET" && req.method !== "HEAD") {
      body = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }

    const request = new Request(url, { method: req.method, headers, body });
    const response = await auth.handler(request);

    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "set-cookie") res.setHeader(key, value);
    });
    // Preserve every Set-Cookie header, including the temporary 2FA challenge
    // cookie issued by sign-in. Some Fetch implementations expose only the
    // combined header, so keep a fallback for runtimes without getSetCookie().
    let cookies = response.headers.getSetCookie?.();
    if (!cookies?.length) {
      const cookieHeader = response.headers.get("set-cookie");
      if (cookieHeader) cookies = [cookieHeader];
    }
    if (cookies?.length) res.setHeader("Set-Cookie", cookies);
    const payload = await response.text();
    return res.end(payload);
  } catch (error) {
    console.error("[auth-handler] request failed", {
      name: error?.name || "UnknownError",
      message: error?.message || "unknown"
    });
    return res.status(500).json({ error: "Authentication service unavailable." });
  }
}
