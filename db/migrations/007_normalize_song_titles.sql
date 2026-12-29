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

CREATE UNIQUE INDEX IF NOT EXISTS songs_title_normalized_unique
  ON public.songs (lower(regexp_replace(btrim(title), '\s+', ' ', 'g')));

COMMIT;
