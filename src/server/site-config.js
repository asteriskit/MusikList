const DEFAULT_HOME_HERO = {
  cabecalho: "Música • Encontros • Comunidade",
  titulo: "Cada encontro tem\\numa trilha especial.",
  descricao: "Acesse os repertórios dos próximos eventos, confira cada momento e encontre os materiais das músicas em um só lugar.",
  cores: { primaria: "#102d25", secundaria: "#315c49", fundo: "#f5f4ef", destaque: "#c7a96b", texto: "#173b30" },
  ativo: true
};

export async function getSiteConfig(pool) {
  const connection = process.env.GLOBAL_CONFIG;
  if (connection) {
    try {
      const response = await fetch(connection, { headers: { accept: "application/json" } });
      if (response.ok) {
        const data = await response.json();
        const config = data.home_hero;
        if (config && typeof config === "object") return normalizeSiteConfig(config);
      }
    } catch (error) {
      console.error("[site-config] Global Config read failed", { message: error?.message });
    }
  }
  const result = await pool.query(
    "SELECT value FROM public.site_settings WHERE key = $1 LIMIT 1",
    ["home_hero"]
  );
  return normalizeSiteConfig(result.rows[0]?.value || DEFAULT_HOME_HERO);
}

export function normalizeSiteConfig(config = {}) {
  const colors = config.cores || {};
  return {
    ...DEFAULT_HOME_HERO,
    ...config,
    cores: {
      primaria: colors.primaria || colors.fundo || DEFAULT_HOME_HERO.cores.primaria,
      secundaria: colors.secundaria || DEFAULT_HOME_HERO.cores.secundaria,
      fundo: colors.primaria ? (colors.fundo || DEFAULT_HOME_HERO.cores.fundo) : DEFAULT_HOME_HERO.cores.fundo,
      destaque: colors.destaque || colors.detalhe || DEFAULT_HOME_HERO.cores.destaque,
      texto: colors.texto || DEFAULT_HOME_HERO.cores.texto
    }
  };
}

export async function syncSiteConfig(config) {
  const token = process.env.VERCEL_API_TOKEN;
  const edgeConfigId = process.env.GLOBAL_CONFIG_ID || "ecfg_d0xweeli1avkm1kpbwg82bjnf3ez";
  if (!token) return { synced: false, reason: "VERCEL_API_TOKEN não configurado." };
  const response = await fetch(`https://api.vercel.com/v1/global-config/${edgeConfigId}/items?teamId=${process.env.VERCEL_TEAM_ID || "team_Y9ikHeKuteoY5D7SbXOD1VBA"}`, {
    method: "PATCH",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ items: [{ operation: "upsert", key: "home_hero", value: config }] })
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Global Config API ${response.status}: ${detail.slice(0, 300)}`);
  }
  return { synced: true };
}
