-- MusikList — migration 001
-- Criar somente na branch development do Neon.
-- Aplicar uma única vez, após confirmar o banco selecionado.

BEGIN;

CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
  event_start_date DATE,
  event_end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT events_valid_date_range
    CHECK (
      event_start_date IS NULL
      OR event_end_date IS NULL
      OR event_end_date >= event_start_date
    )
);

CREATE TABLE songs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
  credit TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE event_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
  position INTEGER NOT NULL CHECK (position >= 0),
  CONSTRAINT event_groups_event_position_unique UNIQUE (event_id, position)
);

CREATE TABLE event_songs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES event_groups(id) ON DELETE CASCADE,
  song_id UUID NOT NULL REFERENCES songs(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position >= 0),
  snapshot_version SMALLINT NOT NULL DEFAULT 1 CHECK (snapshot_version > 0),
  snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT event_songs_group_position_unique UNIQUE (group_id, position)
);


CREATE FUNCTION prevent_event_song_snapshot_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.song_id IS DISTINCT FROM OLD.song_id
     OR NEW.snapshot_version IS DISTINCT FROM OLD.snapshot_version
     OR NEW.snapshot IS DISTINCT FROM OLD.snapshot THEN
    RAISE EXCEPTION 'Historical song snapshots cannot be changed';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER event_songs_snapshot_immutable
BEFORE UPDATE ON event_songs
FOR EACH ROW
EXECUTE FUNCTION prevent_event_song_snapshot_change();

CREATE INDEX events_start_date_idx ON events (event_start_date);
CREATE INDEX events_created_at_idx ON events (created_at DESC);
CREATE INDEX event_groups_event_id_idx ON event_groups (event_id);
CREATE INDEX event_songs_song_id_idx ON event_songs (song_id);

COMMENT ON TABLE events IS 'Eventos/repertórios cadastrados no MusikList.';
COMMENT ON TABLE songs IS 'Cadastro mestre de músicas; não representa versões históricas.';
COMMENT ON TABLE event_groups IS 'Agrupamentos independentes de um evento, preservando a ordem.';
COMMENT ON TABLE event_songs IS 'Vínculos evento-música com snapshot imutável dos dados usados no evento.';
COMMENT ON COLUMN event_songs.snapshot IS 'Cópia dos dados da música no momento do evento; consultas históricas devem usar este JSONB.';
COMMENT ON COLUMN event_songs.song_id IS 'Identidade mestre da música; exclusão bloqueada enquanto houver histórico relacionado.';

COMMIT;
