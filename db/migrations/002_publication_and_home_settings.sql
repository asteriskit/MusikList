-- Orquestra Ahava — migration 002
-- Publicação e configuração da página inicial no Neon.

BEGIN;

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'events_publication_consistency'
      AND conrelid = 'public.events'::regclass
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_publication_consistency
      CHECK (
        (is_published = TRUE AND published_at IS NOT NULL)
        OR (is_published = FALSE AND published_at IS NULL)
      );
  END IF;
END $$;

UPDATE public.events SET published_at = now() WHERE is_published = TRUE AND published_at IS NULL;
UPDATE public.events SET published_at = NULL WHERE is_published = FALSE AND published_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS events_published_start_date_idx
  ON public.events (event_start_date, published_at DESC)
  WHERE is_published = TRUE;

CREATE TABLE IF NOT EXISTS public.site_settings (
  key TEXT PRIMARY KEY CHECK (length(btrim(key)) > 0),
  value JSONB NOT NULL CHECK (jsonb_typeof(value) = 'object'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.site_settings (key, value)
VALUES (
  'home_hero',
  '{"cabecalho":"Ministério . Comunhão . Música","titulo":"Auto de Páscoa 2027 \nA Palavra","descricao":"Já começamos os preparativos para o auto de páscoa deste ano, fique atento as comunicações nos grupo. Participe!!!","cores":{"fundo":"#3c7b90","cabecalho":"#d7bd83","titulo":"#ffffff","descricao":"#d5dfd8","detalhe":"#c7a96b"},"ativo":true}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
