-- MusikList — migration 002
-- Controle de publicação dos eventos.
-- Aplicar somente na branch development do Neon.

BEGIN;

ALTER TABLE events
  ADD COLUMN is_published BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN published_at TIMESTAMPTZ,
  ADD CONSTRAINT events_publication_consistency
    CHECK (
      (is_published = TRUE AND published_at IS NOT NULL)
      OR
      (is_published = FALSE AND published_at IS NULL)
    );

CREATE FUNCTION set_event_publication_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.is_published THEN
    NEW.published_at := COALESCE(NEW.published_at, now());
  ELSE
    NEW.published_at := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER events_publication_timestamp
BEFORE INSERT OR UPDATE OF is_published, published_at
ON events
FOR EACH ROW
EXECUTE FUNCTION set_event_publication_timestamp();

CREATE INDEX events_published_start_date_idx
  ON events (event_start_date)
  WHERE is_published = TRUE;

COMMENT ON COLUMN events.is_published IS
  'Indica se o evento foi explicitamente publicado para consulta pública.';
COMMENT ON COLUMN events.published_at IS
  'Data e hora da publicação; NULL enquanto o evento estiver privado.';

COMMIT;
