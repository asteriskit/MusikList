import { randomUUID } from "node:crypto";
import { auth, pool } from "../src/server/auth.js";

const normalizeText = value => String(value ?? "").normalize("NFC").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
  
  const forwardedProto = request.headers["x-forwarded-proto"];
const protocol = forwardedProto?.split(",")[0]?.trim()
  || (host?.startsWith("localhost") ? "http" : "https");

const requestOrigin = new URL(
  request.url,
  `${protocol}://${host || "localhost"}`
).origin;
  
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

function normalizeRepertoire(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Repertório inválido.");
  const id = UUID_RE.test(String(input.id || "")) ? input.id : randomUUID();
  const title = typeof input.title === "string" ? normalizeText(input.title) : "";
  if (!title) throw new Error("Informe o nome do evento.");
  const startDate = input.eventStartDate || input.eventDate || "";
  const endDate = input.eventEndDate || "";
  const validDate = value => !value || (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value));
  if (!validDate(startDate) || !validDate(endDate)) throw new Error("Data do evento inválida.");
  if (startDate && endDate && endDate < startDate) throw new Error("A data final não pode ser anterior à inicial.");
  if (!Array.isArray(input.groups) || !input.groups.length) throw new Error("O repertório precisa ter agrupamentos.");
  const groups = input.groups.map(group => {
    if (!group || typeof group.name !== "string" || !normalizeText(group.name) || !Array.isArray(group.songs)) {
      throw new Error("O repertório contém um agrupamento inválido.");
    }
    return {
      id: UUID_RE.test(String(group.id || "")) ? group.id : randomUUID(),
      name: normalizeText(group.name),
      isPublished: group.isPublished === true,
      songs: group.songs.map(song => {
        if (!song || typeof song.title !== "string" || !normalizeText(song.title)) throw new Error("O repertório contém uma música inválida.");
        const credit = typeof song.credit === "string" ? song.credit.normalize("NFC").trim().replace(/\s+/g, " ") : "";
        const tone = typeof song.tone === "string" ? song.tone.normalize("NFC").trim().replace(/\s+/g, " ") : "";
        const arranger = typeof song.arranger === "string" ? song.arranger.normalize("NFC").trim().replace(/\s+/g, " ") : "";
        const notes = typeof song.notes === "string" ? song.notes.normalize("NFC").trim().replace(/\s+/g, " ") : "";
        const url = typeof song.url === "string" ? song.url.trim() : "";
        if (url) {
          let parsed;
          try { parsed = new URL(url); } catch { throw new Error("Um link de música é inválido."); }
          if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Os links devem usar HTTP ou HTTPS.");
        }
        return { id: String(song.id || randomUUID()), title: normalizeText(song.title).toLocaleUpperCase("pt-BR"), credit, tone, arranger, notes, url, excludeFromNumbering: song.excludeFromNumbering === true };
      })
    };
  });
  if (!groups.some(group => group.songs.length)) throw new Error("Adicione pelo menos uma música.");
  return {
    id, title,
    eventDate: startDate,
    eventStartDate: startDate,
    eventEndDate: endDate,
    savedAt: input.savedAt || new Date().toISOString(),
    groups
  };
}

async function writeRepertoire(client, input, insertOnly = false) {
  const repertoire = normalizeRepertoire(input);
  if (insertOnly) {
    const inserted = await client.query(
      `INSERT INTO public.events (id, title, event_start_date, event_end_date)
       VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING RETURNING id`,
      [repertoire.id, repertoire.title, repertoire.eventStartDate || null, repertoire.eventEndDate || null]
    );
    if (!inserted.rowCount) return false;
  } else {
    await client.query(
      `INSERT INTO public.events (id, title, event_start_date, event_end_date, created_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title,
         event_start_date = EXCLUDED.event_start_date,
         event_end_date = EXCLUDED.event_end_date,
         created_at = now()`,
      [repertoire.id, repertoire.title, repertoire.eventStartDate || null, repertoire.eventEndDate || null]
    );
    await client.query("DELETE FROM public.event_groups WHERE event_id = $1", [repertoire.id]);
  }

  for (const [groupPosition, group] of repertoire.groups.entries()) {
    await client.query(
      "INSERT INTO public.event_groups (id, event_id, name, position, is_published) VALUES ($1, $2, $3, $4, $5)",
      [group.id, repertoire.id, group.name, groupPosition, group.isPublished]
    );
    for (const [songPosition, song] of group.songs.entries()) {
      let songId = null;
      if (song.credit && song.url) {
        const normalizedTitle = song.title.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
        await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [normalizedTitle]);
        const existingSong = await client.query(
          "SELECT id, credit, url FROM public.songs WHERE lower(regexp_replace(btrim(title), '\\s+', ' ', 'g')) = lower(regexp_replace(btrim($1), '\\s+', ' ', 'g')) ORDER BY (length(btrim(credit)) > 0 AND length(btrim(url)) > 0) DESC, updated_at DESC NULLS LAST LIMIT 1",
          [song.title]
        );
        if (existingSong.rows[0]) {
          songId = existingSong.rows[0].id;
          if (!existingSong.rows[0].credit?.trim() || !existingSong.rows[0].url?.trim()) {
            await client.query(
              "UPDATE public.songs SET title = $1, credit = $2, tone = $3, arranger = $4, notes = $5, url = $6, updated_at = now() WHERE id = $7",
              [song.title, song.credit, song.tone, song.arranger, song.notes, song.url, songId]
            );
          }
        } else {
          const songResult = await client.query(
            "INSERT INTO public.songs (title, credit, tone, arranger, notes, url) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
            [song.title, song.credit, song.tone, song.arranger, song.notes, song.url]
          );
          songId = songResult.rows[0].id;
        }
      }
      await client.query(
        "INSERT INTO public.event_songs (group_id, song_id, position, snapshot) VALUES ($1, $2, $3, $4::jsonb)",
        [group.id, songId, songPosition, JSON.stringify(song)]
      );
    }
  }
  return true;
}

async function readRepertoires() {
  const result = await pool.query(
    `SELECT e.id, e.title,
            to_char(e.event_start_date, 'YYYY-MM-DD') AS event_start_date,
            to_char(e.event_end_date, 'YYYY-MM-DD') AS event_end_date,
            e.created_at, e.is_published, e.published_at,
            g.id AS group_id, g.name AS group_name, g.position AS group_position,
            g.is_published AS group_is_published,
            es.position AS song_position, es.snapshot
       FROM public.events e
       LEFT JOIN public.event_groups g ON g.event_id = e.id
       LEFT JOIN public.event_songs es ON es.group_id = g.id
      ORDER BY e.created_at DESC, e.id, g.position, es.position`
  );
  const items = new Map();
  for (const row of result.rows) {
    let item = items.get(row.id);
    if (!item) {
      const startDate = row.event_start_date ? String(row.event_start_date).slice(0, 10) : "";
      item = {
        id: row.id, title: row.title, eventDate: startDate,
        eventStartDate: startDate,
        eventEndDate: row.event_end_date ? String(row.event_end_date).slice(0, 10) : "",
        savedAt: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString(),
        isPublished: row.is_published === true,
        publishedAt: row.published_at ? (row.published_at instanceof Date ? row.published_at.toISOString() : new Date(row.published_at).toISOString()) : null,
        groups: []
      };
      items.set(row.id, item);
    }
    if (row.group_id) {
      let group = item.groups.find(entry => entry.id === row.group_id);
      if (!group) {
        group = { id: row.group_id, name: row.group_name, isPublished: row.group_is_published === true, songs: [] };
        item.groups.push(group);
      }
      if (row.snapshot) group.songs.push(typeof row.snapshot === "string" ? JSON.parse(row.snapshot) : row.snapshot);
    }
  }
  return [...items.values()];
}

async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function parseBody(body) {
  if (typeof body === "string") {
    try { return JSON.parse(body); } catch { throw new Error("JSON inválido."); }
  }
  return body;
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "Method not allowed" });
  }
  try {
    await requireAdmin(request);
    if (request.method === "GET") {
      return response.status(200).json({ repertoires: await readRepertoires() });
    }
    const body = parseBody(request.body);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response.status(400).json({ error: "Corpo da solicitação inválido." });
    }
    if (body.action === "save") {
      const repertoire = normalizeRepertoire(body.repertoire);
      await withTransaction(client => writeRepertoire(client, repertoire));
      const repertoires = await readRepertoires();
      return response.status(200).json({ ok: true, repertoire: repertoires.find(item => item.id === repertoire.id) });
    }
    if (body.action === "sync") {
      if (!Array.isArray(body.repertoires) || body.repertoires.length > 500) {
        return response.status(400).json({ error: "Lista de repertórios inválida ou acima do limite." });
      }
      const imported = await withTransaction(async client => {
        let count = 0;
        for (const item of body.repertoires) if (await writeRepertoire(client, item, true)) count += 1;
        return count;
      });
      return response.status(200).json({ ok: true, imported });
    }
    if (body.action === "replace") {
      if (!Array.isArray(body.repertoires) || body.repertoires.length > 500) {
        return response.status(400).json({ error: "Lista de repertórios inválida ou acima do limite." });
      }
      await withTransaction(async client => {
        await client.query("DELETE FROM public.events");
        for (const item of body.repertoires) await writeRepertoire(client, item, true);
      });
      return response.status(200).json({ ok: true, replaced: body.repertoires.length });
    }
    if (body.action === "delete") {
      if (!UUID_RE.test(String(body.id || ""))) return response.status(400).json({ error: "Identificador inválido." });
      const result = await pool.query("DELETE FROM public.events WHERE id = $1", [body.id]);
      return response.status(200).json({ ok: true, deleted: result.rowCount === 1 });
    }
    return response.status(400).json({ error: "Ação inválida." });
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600
      ? error.status : 503;
    console.error("[repertoires] request failed", { status, name: error?.name || "UnknownError", code: error?.code || "NO_CODE", table: error?.table || null, constraint: error?.constraint || null, column: error?.column || null });
    return response.status(status).json({
      error: status === 503 ? "Não foi possível acessar os repertórios no banco de dados." : error.message
    });
  }
}
