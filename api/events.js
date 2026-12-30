import { auth, pool } from "../src/server/auth.js";
import { getPublishedEvents, publishEvent, unpublishEvent } from "../src/server/github-app.js";

function toHeaders(source) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(source || {})) {
    if (Array.isArray(value)) headers.set(key, value.join(", "));
    else if (value !== undefined) headers.set(key, String(value));
  }
  return headers;
}

async function requireAdmin(request) {
  const host = request.headers.host;
  const requestOrigin = new URL(request.url, `https://${host || "localhost"}`).origin;
  const origin = request.headers.origin;
  if (!host || (origin && origin !== requestOrigin)) {
    const error = new Error("Origem da solicitação não autorizada.");
    error.status = 403;
    throw error;
  }
  const session = await auth.api.getSession({ headers: toHeaders(request.headers) });
  if (!session?.user) {
    const error = new Error("Autenticação necessária.");
    error.status = 401;
    throw error;
  }
  if (session.user.twoFactorEnabled !== true) {
    const error = new Error("A autenticação em dois fatores é obrigatória.");
    error.status = 403;
    throw error;
  }
  const access = await pool.query(
    "SELECT EXISTS (SELECT 1 FROM public.app_admins WHERE user_id = $1 AND is_active = TRUE) AS is_admin",
    [session.user.id]
  );
  if (!access.rows[0]?.is_admin) {
    const error = new Error("Acesso administrativo não autorizado.");
    error.status = 403;
    throw error;
  }
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  try {
    if (request.method === "GET") {
      const result = await pool.query(
        "SELECT id, published_at FROM public.events WHERE is_published = TRUE ORDER BY published_at DESC"
      );
      const events = result.rows.map(row => ({
        id: String(row.id),
        publishedAt: row.published_at instanceof Date
          ? row.published_at.toISOString()
          : new Date(row.published_at).toISOString()
      }));
      return response.status(200).json({ events });
    }

    await requireAdmin(request);
    let body = request.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); }
      catch { return response.status(400).json({ error: "JSON inválido." }); }
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response.status(400).json({ error: "Corpo da solicitação inválido." });
    }

    const result = body.action === "publish"
      ? await publishEvent(body.event)
      : body.action === "unpublish"
        ? await unpublishEvent(body.eventId)
        : null;
    if (!result) return response.status(400).json({ error: "Ação de publicação inválida." });

    if (body.action === "publish") {
      const updated = await pool.query(
        "UPDATE public.events SET is_published = TRUE, published_at = $2 WHERE id = $1 RETURNING id",
        [body.event.id, result.publishedAt]
      );
      if (!updated.rowCount) throw new Error("Evento não encontrado no cadastro do Neon. Salve o repertório antes de publicar.");
    } else {
      await pool.query(
        "UPDATE public.events SET is_published = FALSE, published_at = NULL WHERE id = $1",
        [body.eventId]
      );
    }

    return response.status(200).json({
      ok: true,
      message: body.action === "publish" ? "Repertório publicado." : "Repertório despublicado.",
      ...result
    });
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600
      ? error.status : 503;
    console.error("[events] publication request failed", {
      status, name: error?.name || "UnknownError", message: error?.message || "unknown"
    });
    return response.status(status).json({
      error: status === 503
        ? "Não foi possível atualizar os eventos publicados. Verifique as configurações do GitHub App."
        : error.message
    });
  }
}
