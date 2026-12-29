-- MusikList — migration 007
-- Consolida títulos duplicados, padroniza títulos em maiúsculas e impede novas duplicatas.

BEGIN;

WITH ranked AS (
  SELECT id,
         first_value(id) OVER (
           PARTITION BY lower(regexp_replace(btrim(title), '\s+', ' ', 'g'))
           ORDER BY (length(btrim(credit)) > 0 AND length(btrim(url)) > 0) DESC,
                    updated_at DESC NULLS LAST,
                    created_at ASC,
                    id ASC
         ) AS canonical_id,
         row_number() OVER (
           PARTITION BY lower(regexp_replace(btrim(title), '\s+', ' ', 'g'))
           ORDER BY (length(btrim(credit)) > 0 AND length(btrim(url)) > 0) DESC,
                    updated_at DESC NULLS LAST,
                    created_at ASC,
                    id ASC
         ) AS position
    FROM public.songs
)
UPDATE public.event_songs AS es
   SET song_id = ranked.canonical_id
  FROM ranked
 WHERE es.song_id = ranked.id
   AND ranked.position > 1;

WITH ranked AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY lower(regexp_replace(btrim(title), '\s+', ' ', 'g'))
           ORDER BY (length(btrim(credit)) > 0 AND length(btrim(url)) > 0) DESC,
                    updated_at DESC NULLS LAST,
                    created_at ASC,
                    id ASC
         ) AS position
    FROM public.songs
)
DELETE FROM public.songs AS songs
 USING ranked
 WHERE songs.id = ranked.id
   AND ranked.position > 1;

UPDATE public.songs
   SET title = upper(regexp_replace(btrim(title), '\s+', ' ', 'g')),
       updated_at = now();

UPDATE public.event_songs
   SET snapshot = jsonb_set(
     snapshot,
     '{title}',
     to_jsonb(upper(regexp_replace(btrim(snapshot->>'title'), '\s+', ' ', 'g'))),
     true
   )
 WHERE snapshot ? 'title';

CREATE UNIQUE INDEX IF NOT EXISTS songs_title_normalized_unique
  ON public.songs (lower(regexp_replace(btrim(title), '\s+', ' ', 'g')));

COMMIT;
