import { auth, pool } from "../src/server/auth.js";
import { getPublishedEvent } from "../src/server/public-data.js";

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
  const protocol = request.headers["x-forwarded-proto"]?.split(",")[0]?.trim() || "https";
  const requestOrigin = new URL(request.url, `${protocol}://${host || "localhost"}`).origin;
  if (!host || (request.headers.origin && request.headers.origin !== requestOrigin)) {
    const error = new Error("Origem da solicitação não autorizada."); error.status = 403; throw error;
  }
  const session = await auth.api.getSession({ headers: toHeaders(request.headers) });
  if (!session?.user) { const error = new Error("Autenticação necessária."); error.status = 401; throw error; }
  if (session.user.twoFactorEnabled !== true) { const error = new Error("A autenticação em dois fatores é obrigatória."); error.status = 403; throw error; }
  const access = await pool.query(
    "SELECT EXISTS (SELECT 1 FROM public.app_admins WHERE user_id = $1 AND is_active = TRUE) AS is_admin",
    [session.user.id]
  );
  if (!access.rows[0]?.is_admin) { const error = new Error("Acesso administrativo não autorizado."); error.status = 403; throw error; }
}

export default async function handler(request, response) {
  if (request.method === "GET") {
    const eventId = typeof request.query?.id === "string" ? request.query.id : "";
    if (eventId) {
      response.setHeader("Cache-Control", "public, max-age=5, s-maxage=10, stale-while-revalidate=30");
      try {
        const event = await getPublishedEvent(pool, eventId);
        return event
          ? response.status(200).json({ event })
          : response.status(404).json({ error: "Evento não encontrado ou não publicado." });
      } catch (error) {
        console.error("[events] public read failed", { message: error?.message });
        return response.status(503).json({ error: "Não foi possível carregar o repertório." });
      }
    }
    response.setHeader("Cache-Control", "no-store");
    try {
      const result = await pool.query(
        "SELECT id, published_at FROM public.events WHERE is_published = TRUE ORDER BY published_at DESC"
      );
      return response.status(200).json({ events: result.rows.map(row => ({
        id: String(row.id),
        publishedAt: row.published_at instanceof Date ? row.published_at.toISOString() : new Date(row.published_at).toISOString()
      })) });
    } catch (error) {
      console.error("[events] publication status read failed", { message: error?.message });
      return response.status(503).json({ error: "Não foi possível consultar o status da publicação." });
    }
  }

  if (request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "Method not allowed" });
  }

  try {
    await requireAdmin(request);
    let body = request.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch { return response.status(400).json({ error: "JSON inválido." }); }
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response.status(400).json({ error: "Corpo da solicitação inválido." });
    }
    const eventId = String(body.eventId || body.event?.id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)) {
      return response.status(400).json({ error: "Identificador do evento inválido." });
    }

    if (body.action === "publish-group" || body.action === "unpublish-group") {
      const groupId = String(body.groupId || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(groupId)) {
        return response.status(400).json({ error: "Identificador da cena inválido." });
      }
      const published = body.action === "publish-group";
      const result = await pool.query(
        `UPDATE public.event_groups g
            SET is_published = $3
          WHERE g.id = $1
            AND g.event_id = $2
            AND NOT EXISTS (SELECT 1 FROM public.event_songs es WHERE es.group_id = g.id)
          RETURNING g.id`,
        [groupId, eventId, published]
      );
      if (!result.rowCount) {
        const exists = await pool.query("SELECT EXISTS (SELECT 1 FROM public.event_groups WHERE id = $1 AND event_id = $2) AS found", [groupId, eventId]);
        if (exists.rows[0]?.found) return response.status(409).json({ error: "A publicação pelo globo é exclusiva para cenas sem músicas." });
        return response.status(404).json({ error: "Cena não encontrada neste evento. Salve o repertório antes de publicar a cena." });
      }
      return response.status(200).json({ ok: true, isPublished: published, message: published ? "Cena publicada." : "Cena despublicada." });
    }

    if (body.action === "publish") {
      const result = await pool.query(
        "UPDATE public.events SET is_published = TRUE, published_at = now() WHERE id = $1 RETURNING id, published_at",
        [eventId]
      );
      if (!result.rowCount) return response.status(404).json({ error: "Salve o repertório no Neon antes de publicar." });
      const publishedAt = result.rows[0].published_at instanceof Date
        ? result.rows[0].published_at.toISOString() : new Date(result.rows[0].published_at).toISOString();
      return response.status(200).json({ ok: true, publishedAt, message: "Repertório publicado." });
    }
    if (body.action === "unpublish") {
      const result = await pool.query(
        "UPDATE public.events SET is_published = FALSE, published_at = NULL WHERE id = $1 RETURNING id",
        [eventId]
      );
      if (!result.rowCount) return response.status(404).json({ error: "Evento não encontrado." });
      return response.status(200).json({ ok: true, message: "Repertório despublicado." });
    }
    return response.status(400).json({ error: "Ação de publicação inválida." });
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : 503;
    console.error("[events] publication request failed", { status, name: error?.name || "UnknownError", message: error?.message || "unknown" });
    return response.status(status).json({ error: status === 503 ? "Não foi possível atualizar o status da publicação no Neon." : error.message });
  }
}
