-- Orquestra Ahava — migration 003
-- Publicação independente de cenas vazias.

BEGIN;

ALTER TABLE public.event_groups
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;

-- Only genuinely empty scenes inherit publication in already-published events.
UPDATE public.event_groups g
   SET is_published = TRUE
  FROM public.events e
 WHERE e.id = g.event_id
   AND e.is_published = TRUE
   AND NOT EXISTS (
     SELECT 1 FROM public.event_songs es WHERE es.group_id = g.id
   );

-- A scene containing incomplete songs is not an empty scene.
UPDATE public.event_groups g
   SET is_published = FALSE
 WHERE EXISTS (
   SELECT 1 FROM public.event_songs es WHERE es.group_id = g.id
 );

COMMIT;
