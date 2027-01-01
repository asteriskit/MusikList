import { auth, pool } from "../src/server/auth.js";
import { getHomeHero } from "../src/server/public-data.js";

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

function parseBody(body) {
  if (typeof body === "string") { try { return JSON.parse(body); } catch { return null; } }
  return body;
}

const DEFAULT_PALETTE = {
  primaria: "#102d25",
  secundaria: "#315c49",
  fundo: "#f5f4ef",
  destaque: "#c7a96b",
  texto: "#173b30"
};

export default async function handler(request, response) {
  if (request.method === "GET") {
    response.setHeader("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
    try {
      const config = await getHomeHero(pool);
      const legacy = config?.cores || {};
      config.cores = {
        primaria: legacy.primaria || legacy.fundo || DEFAULT_PALETTE.primaria,
        secundaria: legacy.secundaria || DEFAULT_PALETTE.secundaria,
        fundo: legacy.primaria ? (legacy.fundo || DEFAULT_PALETTE.fundo) : DEFAULT_PALETTE.fundo,
        destaque: legacy.destaque || legacy.detalhe || DEFAULT_PALETTE.destaque,
        texto: legacy.texto || DEFAULT_PALETTE.texto
      };
      return response.status(200).json(config);
    } catch (error) {
      console.error("[initial-message] read failed", { message: error?.message });
      return response.status(503).json({ error: "Não foi possível carregar a configuração da página inicial." });
    }
  }
  if (request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "Method not allowed" });
  }
  try {
    await requireAdmin(request);
    const body = parseBody(request.body);
    if (!body || typeof body !== "object" || Array.isArray(body)) return response.status(400).json({ error: "Corpo da solicitação inválido." });
    const fields = { cabecalho: body.cabecalho, titulo: body.titulo, descricao: body.descricao };
    if (Object.values(fields).some(value => typeof value !== "string" || value.length > 1000)) {
      return response.status(400).json({ error: "Cabeçalho, título e descrição devem ser textos de até 1.000 caracteres cada." });
    }
    if (typeof body.ativo !== "boolean") return response.status(400).json({ error: "O campo ativo deve ser booleano." });
    const colors = body.cores && typeof body.cores === "object" && !Array.isArray(body.cores) ? body.cores : {};
    const safeColors = {};
    for (const key of Object.keys(DEFAULT_PALETTE)) {
      const value = colors[key] ?? DEFAULT_PALETTE[key];
      if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) return response.status(400).json({ error: "Cor inválida: " + key });
      safeColors[key] = value;
    }
    const config = {
      cabecalho: body.cabecalho.trim(),
      titulo: body.titulo.trim(),
      descricao: body.descricao.trim(),
      cores: safeColors,
      ativo: body.ativo,
      atualizadoEm: new Date().toISOString()
    };
    await pool.query(
      `INSERT INTO public.site_settings (key, value, updated_at)
       VALUES ('home_hero', $1::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify(config)]
    );
    return response.status(200).json({ ok: true, message: "Configuração e paleta do site salvas no Neon.", config });
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : 503;
    console.error("[initial-message] save failed", { status, message: error?.message });
    return response.status(status).json({ error: status === 503 ? "Não foi possível salvar a configuração no Neon." : error.message });
  }
}
