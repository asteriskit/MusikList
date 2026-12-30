import { auth, pool } from "../src/server/auth.js";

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
  const protocol = request.headers["x-forwarded-proto"]?.split(",")[0]?.trim()
    || (host?.startsWith("localhost") ? "http" : "https");
  const requestOrigin = new URL(request.url, `${protocol}://${host || "localhost"}`).origin;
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

function normalizeSong(input) {
  if (!input || typeof input.title !== "string") throw new Error("Música inválida.");
  const song = {
    title: input.title.normalize("NFC").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim().toLocaleUpperCase("pt-BR"),
    credit: typeof input.credit === "string" ? input.credit.normalize("NFC").trim().replace(/\s+/g, " ") : "",
    tone: typeof input.tone === "string" ? input.tone.normalize("NFC").trim().replace(/\s+/g, " ") : "",
    arranger: typeof input.arranger === "string" ? input.arranger.normalize("NFC").trim().replace(/\s+/g, " ") : "",
    notes: typeof input.notes === "string" ? input.notes.normalize("NFC").trim().replace(/\s+/g, " ") : "",
    url: typeof input.url === "string" ? input.url.trim() : ""
  };
  if (!song.title || !song.credit || !song.url) throw new Error("A biblioteca aceita somente músicas com nome, crédito e link.");
  let parsed;
  try { parsed = new URL(song.url); } catch { throw new Error("Link de música inválido."); }
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("O link deve usar HTTP ou HTTPS.");
  song.url = parsed.href;
  return song;
}

async function listSongs() {
  const result = await pool.query(
    "SELECT id, title, credit, tone, arranger, notes, url, created_at, updated_at FROM public.songs WHERE length(btrim(credit)) > 0 AND length(btrim(url)) > 0 ORDER BY title COLLATE \"pt-BR-x-icu\""
  );
  return result.rows;
}

async function updateSong(input) {
  if (!input || typeof input.id !== 'string' || !input.id.trim()) throw new Error('Identificador da música inválido.');
  const song = normalizeSong(input);
  const duplicate = await pool.query(
    "SELECT id FROM public.songs WHERE lower(regexp_replace(btrim(title), '\\s+', ' ', 'g')) = lower(regexp_replace(btrim($1), '\\s+', ' ', 'g')) AND id <> $2 LIMIT 1",
    [song.title, input.id]
  );
  if (duplicate.rows[0]) { const error = new Error("Já existe outra música com esse título na biblioteca."); error.status = 409; throw error; }
  const result = await pool.query(
    'UPDATE public.songs SET title = $1, credit = $2, tone = $3, arranger = $4, notes = $5, url = $6, updated_at = now() WHERE id = $7 RETURNING id, title, credit, tone, arranger, notes, url, created_at, updated_at',
    [song.title, song.credit, song.tone, song.arranger, song.notes, song.url, input.id]
  );
  if (!result.rowCount) { const error = new Error('Música não encontrada na biblioteca.'); error.status = 404; throw error; }
  return result.rows[0];
}
async function syncSongs(input) {
  if (!Array.isArray(input) || input.length > 1000) throw new Error("Lista de músicas inválida.");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const raw of input) {
      const song = normalizeSong(raw);
      const normalizedTitle = song.title.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [normalizedTitle]);
      const existing = await client.query(
        "SELECT id, credit, url FROM public.songs WHERE lower(regexp_replace(btrim(title), '\\s+', ' ', 'g')) = lower(regexp_replace(btrim($1), '\\s+', ' ', 'g')) ORDER BY (length(btrim(credit)) > 0 AND length(btrim(url)) > 0) DESC, updated_at DESC NULLS LAST LIMIT 1",
        [song.title]
      );
      if (existing.rows[0]) {
        if (!existing.rows[0].credit?.trim() || !existing.rows[0].url?.trim()) {
          await client.query(
            "UPDATE public.songs SET title = $1, credit = $2, tone = $3, arranger = $4, notes = $5, url = $6, updated_at = now() WHERE id = $7",
            [song.title, song.credit, song.tone, song.arranger, song.notes, song.url, existing.rows[0].id]
          );
        }
      } else {
        await client.query(
          "INSERT INTO public.songs (title, credit, tone, arranger, notes, url) VALUES ($1, $2, $3, $4, $5, $6)",
          [song.title, song.credit, song.tone, song.arranger, song.notes, song.url]
        );
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST", "PATCH"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST, PATCH");
    return response.status(405).json({ error: "Method not allowed" });
  }
  try {
    await requireAdmin(request);
    if (request.method === "GET") return response.status(200).json({ songs: await listSongs() });
    const body = typeof request.body === "string" ? JSON.parse(request.body) : request.body;
    if (request.method === "PATCH") {
      await updateSong(body?.song);
      return response.status(200).json({ ok: true, songs: await listSongs() });
    }
    await syncSongs(body?.songs);
    return response.status(200).json({ ok: true, songs: await listSongs() });
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : 503;
    console.error("[songs] request failed", { status, name: error?.name || "UnknownError", code: error?.code || "NO_CODE" });
    return response.status(status).json({ error: status === 503 ? "Não foi possível sincronizar a biblioteca no banco de dados." : error.message });
  }
}
