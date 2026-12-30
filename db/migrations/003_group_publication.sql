-- Orquestra Ahava — migration 003
-- Publicação independente de cenas vazias.

BEGIN;

ALTER TABLE public.event_groups
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;

-- Preserve the existing public appearance for empty scenes in already-published events.
UPDATE public.event_groups g
   SET is_published = TRUE
  FROM public.events e
 WHERE e.id = g.event_id
   AND e.is_published = TRUE
   AND NOT EXISTS (
     SELECT 1
       FROM public.event_songs es
      WHERE es.group_id = g.id
        AND NULLIF(BTRIM(es.snapshot->>'url'), '') IS NOT NULL
   );

COMMIT;
