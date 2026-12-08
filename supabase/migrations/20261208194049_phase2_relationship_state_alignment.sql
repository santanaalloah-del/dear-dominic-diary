-- Align the live relationship state and canonical stage with the established-couple modules.
-- Preserve the user's real shared-history boundary; this changes relationship stage only.

with eligible_users as (
  select user_id
  from public.relationship_state
  where relationship_status = 'couple'
    and relationship_label = 'boyfriend_girlfriend'
    and living_together = true
)
update public.relationship_state as rs
set current_dynamic = 'established committed romantic relationship',
    current_notes = 'Alloah and Dominic are an established, committed romantic couple who live together in New York City. Their relationship is emotionally meaningful and familiar, and continues to deepen through real shared experiences, affection, attraction, personal growth, and naturally arising disagreements and repair. Detailed shared history begins inside Diário; do not fabricate past events or milestones.',
    updated_at = now()
where rs.user_id in (select user_id from eligible_users)
  and rs.current_dynamic ilike '%early%';

with eligible_users as (
  select user_id
  from public.relationship_state
  where relationship_status = 'couple'
    and relationship_label = 'boyfriend_girlfriend'
    and living_together = true
)
update public.canon_registry as cr
set value = jsonb_set(
      cr.value,
      '{stage}',
      to_jsonb('established_committed_relationship'::text),
      true
    ),
    updated_at = now()
where cr.user_id in (select user_id from eligible_users)
  and cr.canon_key = 'relationship.stage'
  and cr.is_current = true
  and cr.value->>'stage' = 'early_relationship';
