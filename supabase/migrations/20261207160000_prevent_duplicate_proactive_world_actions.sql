-- One proactive event can create at most one letter OR keepsake artifact,
-- plus one matching Chat action card. Prevent retries/races from duplicating them.
CREATE UNIQUE INDEX IF NOT EXISTS diario_items_proactive_world_artifact_once
ON public.diario_items (
  user_id,
  (data ->> 'proactive_event_id')
)
WHERE data ->> 'source' = 'proactive-brain'
  AND data ->> 'proactive_event_id' IS NOT NULL
  AND kind IN ('letter', 'keepsake');

CREATE UNIQUE INDEX IF NOT EXISTS diario_items_proactive_world_chat_action_once
ON public.diario_items (
  user_id,
  (data ->> 'proactive_event_id')
)
WHERE data ->> 'source' = 'proactive-brain'
  AND data ->> 'proactive_event_id' IS NOT NULL
  AND kind = 'chat_media';
