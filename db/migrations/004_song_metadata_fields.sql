-- MusikList — migration 004
-- Executar somente na branch development do Neon, após confirmar o banco selecionado.
-- Adiciona metadados opcionais sem alterar os registros existentes.

BEGIN;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS tone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS arranger TEXT NOT NULL DEFAULT '';

COMMIT;
