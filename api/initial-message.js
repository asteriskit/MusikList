import { auth, pool } from "../src/server/auth.js";
import { getInitialMessage, publishInitialMessage } from "../src/server/github-app.js";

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

  if (!["GET", "POST"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  try {
    if (request.method === "GET") {
      const config = await getInitialMessage();
      return response.status(200).json(config);
    }
    const host = request.headers.host;
    const requestOrigin = new URL(request.url, `https://${host || "localhost"}`).origin;
    const origin = request.headers.origin;
    if (!host || (origin && origin !== requestOrigin)) {
      return response.status(403).json({ error: "Origem da solicitação não autorizada." });
    }
    const session = await auth.api.getSession({ headers: toHeaders(request.headers) });
    if (!session?.user) return response.status(401).json({ error: "Autenticação necessária." });
    if (session.user.twoFactorEnabled !== true) {
      return response.status(403).json({ error: "A autenticação em dois fatores é obrigatória." });
    }

    const access = await pool.query(
      "SELECT EXISTS (SELECT 1 FROM public.app_admins WHERE user_id = $1 AND is_active = TRUE) AS is_admin",
      [session.user.id]
    );
    if (!access.rows[0]?.is_admin) {
      return response.status(403).json({ error: "Acesso administrativo não autorizado." });
    }

    let body = request.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); }
      catch { return response.status(400).json({ error: "JSON inválido." }); }
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response.status(400).json({ error: "Corpo da solicitação inválido." });
    }

    const result = await publishInitialMessage({
      cabecalho: body.cabecalho,
      titulo: body.titulo,
      descricao: body.descricao,
      ativo: body.ativo,
      cores: body.cores
    });

    return response.status(200).json({
      ok: true,
      message: "Mensagem inicial publicada no repositório.",
      ...result
    });
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600
      ? error.status
      : 503;
    console.error("[initial-message] publication failed", {
      status,
      name: error?.name || "UnknownError",
      message: error?.message || "unknown"
    });
    return response.status(status).json({
      error: status === 503
        ? "Não foi possível publicar a mensagem inicial. Verifique as configurações do GitHub App."
        : error.message
    });
  }
}
