-- MusikList — migration 005
-- Permite manter músicas incompletas no repertório sem promovê-las à biblioteca.
-- Aplicar somente na branch Neon de validação após revisão.

BEGIN;

ALTER TABLE public.event_songs
  ALTER COLUMN song_id DROP NOT NULL;

COMMIT;
