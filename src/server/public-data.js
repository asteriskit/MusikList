const DEFAULT_HOME_HERO = {
  cabecalho: "Ministério . Comunhão . Música",
  titulo: "Auto de Páscoa 2027 \nA Palavra",
  descricao: "Já começamos os preparativos para o auto de páscoa deste ano, fique atento as comunicações nos grupo. Participe!!!",
  cores: {
    fundo: "#3c7b90",
    cabecalho: "#d7bd83",
    titulo: "#ffffff",
    descricao: "#d5dfd8",
    detalhe: "#c7a96b"
  },
  ativo: true
};

export async function getHomeHero(pool) {
  const result = await pool.query(
    "SELECT value FROM public.site_settings WHERE key = $1 LIMIT 1",
    ["home_hero"]
  );
  return result.rows[0]?.value || DEFAULT_HOME_HERO;
}

export async function getPublishedEvent(pool, eventId) {
  const result = await pool.query(
    `SELECT e.id, e.title,
            to_char(e.event_start_date, 'YYYY-MM-DD') AS event_start_date,
            to_char(e.event_end_date, 'YYYY-MM-DD') AS event_end_date,
            e.published_at,
            g.id AS group_id, g.name AS group_name, g.position AS group_position,
            es.position AS song_position, es.snapshot
       FROM public.events e
       LEFT JOIN public.event_groups g ON g.event_id = e.id
        AND (
          EXISTS (
            SELECT 1 FROM public.event_songs complete_song
             WHERE complete_song.group_id = g.id
               AND NULLIF(BTRIM(complete_song.snapshot->>'title'), '') IS NOT NULL
               AND NULLIF(BTRIM(complete_song.snapshot->>'credit'), '') IS NOT NULL
               AND NULLIF(BTRIM(complete_song.snapshot->>'url'), '') IS NOT NULL
          )
          OR (
            g.is_published = TRUE
            AND NOT EXISTS (SELECT 1 FROM public.event_songs any_song WHERE any_song.group_id = g.id)
          )
        )
       LEFT JOIN public.event_songs es ON es.group_id = g.id
        AND NULLIF(BTRIM(es.snapshot->>'title'), '') IS NOT NULL
        AND NULLIF(BTRIM(es.snapshot->>'credit'), '') IS NOT NULL
        AND NULLIF(BTRIM(es.snapshot->>'url'), '') IS NOT NULL
      WHERE e.id = $1 AND e.is_published = TRUE
      ORDER BY g.position, es.position`,
    [eventId]
  );
  if (!result.rows.length) return null;
  const first = result.rows[0];
  const event = {
    id: String(first.id),
    title: first.title,
    eventStartDate: first.event_start_date ? String(first.event_start_date).slice(0, 10) : "",
    eventDate: first.event_start_date ? String(first.event_start_date).slice(0, 10) : "",
    eventEndDate: first.event_end_date ? String(first.event_end_date).slice(0, 10) : "",
    publishedAt: first.published_at instanceof Date ? first.published_at.toISOString() : new Date(first.published_at).toISOString(),
    groups: []
  };
  for (const row of result.rows) {
    if (!row.group_id) continue;
    let group = event.groups.at(-1);
    if (!group || group.id !== String(row.group_id)) {
      group = { id: String(row.group_id), name: row.group_name, songs: [] };
      event.groups.push(group);
    }
    if (row.snapshot) group.songs.push(typeof row.snapshot === "string" ? JSON.parse(row.snapshot) : row.snapshot);
  }
  return event;
}

export async function getPublicHome(pool) {
  const result = await pool.query(`
    SELECT
      (SELECT value FROM public.site_settings WHERE key = 'home_hero' LIMIT 1) AS config,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', e.id,
          'title', e.title,
          'eventStartDate', e.event_start_date,
          'eventDate', e.event_start_date,
          'eventEndDate', e.event_end_date,
          'publishedAt', e.published_at,
          'groupCount', (SELECT count(*) FROM public.event_groups g WHERE g.event_id = e.id AND (EXISTS (SELECT 1 FROM public.event_songs complete_song WHERE complete_song.group_id = g.id AND NULLIF(BTRIM(complete_song.snapshot->>'title'), '') IS NOT NULL AND NULLIF(BTRIM(complete_song.snapshot->>'credit'), '') IS NOT NULL AND NULLIF(BTRIM(complete_song.snapshot->>'url'), '') IS NOT NULL) OR (g.is_published = TRUE AND NOT EXISTS (SELECT 1 FROM public.event_songs any_song WHERE any_song.group_id = g.id)))),
          'songCount', (SELECT count(*) FROM public.event_songs es JOIN public.event_groups g ON g.id = es.group_id WHERE g.event_id = e.id AND NULLIF(BTRIM(es.snapshot->>'title'), '') IS NOT NULL AND NULLIF(BTRIM(es.snapshot->>'credit'), '') IS NOT NULL AND NULLIF(BTRIM(es.snapshot->>'url'), '') IS NOT NULL)
        ) ORDER BY e.event_start_date NULLS LAST, e.published_at DESC)
        FROM public.events e
        WHERE e.is_published = TRUE
      ), '[]'::jsonb) AS events
  `);
  return { config: result.rows[0]?.config || DEFAULT_HOME_HERO, events: result.rows[0]?.events || [] };
}
