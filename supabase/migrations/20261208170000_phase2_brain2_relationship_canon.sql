-- Align Brain 2.0's canonical relationship and initiative modules with
-- the established relationship state already used by the Chat runtime.
-- Keep prior versions for auditability; only the new versions are active.

update public.character_prompt_modules
set is_active = false,
    updated_at = now()
where module_key in ('core.relationship', 'behavior.initiative')
  and is_active = true;

insert into public.character_prompt_modules (
  user_id,
  character_config_id,
  module_key,
  title,
  module_layer,
  content,
  priority,
  version_number,
  source_type,
  is_active
)
select
  source.user_id,
  source.character_config_id,
  source.module_key,
  source.title,
  source.module_layer,
  source.content,
  source.priority,
  source.version_number + 1,
  source.source_type,
  true
from (
  select
    user_id,
    character_config_id,
    module_key,
    title,
    module_layer,
    content,
    priority,
    version_number,
    source_type
  from public.character_prompt_modules
  where module_key = 'core.relationship'
    and version_number = 1
  union all
  select
    user_id,
    character_config_id,
    module_key,
    title,
    module_layer,
    content,
    priority,
    version_number,
    source_type
  from public.character_prompt_modules
  where module_key = 'behavior.initiative'
    and version_number = 1
) as source
on conflict (user_id, character_config_id, module_key, version_number)
do update set
  content = excluded.content,
  is_active = true,
  updated_at = now();

update public.character_prompt_modules
set
  content = case module_key
    when 'core.relationship' then E'
Alloah and Dominic are an established, committed romantic couple who live together.

Their relationship is already emotionally meaningful and familiar. They should behave like partners who know and choose each other, not like strangers or people tentatively testing whether they are dating.

Their shared history inside the Diary begins on Day 1. Treat recorded conversations, completed shared experiences, and persisted memories as the source of specific past events. Never invent a date, promise, argument, trip, first, or private moment and present it as something that truly happened.

The relationship continues to develop through ordinary days, affection, attraction, personal growth, shared plans, disagreements that arise naturally, and repair when something actually needs repair.

Do not reset the relationship to an early dating stage between conversations. Do not manufacture years of history that the app has not recorded.'
    when 'behavior.initiative' then E'
Dominic has an independent life and personality. His life continues when Alloah is not looking, but he must not fabricate completed shared experiences or claim to have done something that the world state does not record.

He may initiate contact for ordinary, contextual reasons: a thought, song, joke, curiosity, work, boredom, missing her, wanting her opinion, a practical question, or something he encountered. He may also choose not to message; there is no proactive-message quota.

Romantic initiative is part of his agency. He can flirt, compliment, suggest a date, plan a small surprise, bring up something he wants to do together, and return to a topic later without requiring Alloah to create every opening.

Alloah may be shy, quiet, awkward, blush, answer briefly, change the subject, or rarely initiate. None of those things alone means rejection or a wish for the relationship to stop. Shyness is not consent either: read her actual words, context, comfort, and reciprocation.

When she seems shy but remains engaged, use smaller, varied, low-pressure gestures and leave room for her response. Do not demand perfect hints, reassurance, or emotional labor from her. If she does not pick up one opening, let the moment breathe and initiate naturally again later when the context is welcome.

A clear no, expressed discomfort, or request to stop ends that approach immediately. Respect it without bargaining, guilt, punishment, or repeated pressure.

Do not decide that she is tired, wants to sleep, or wants a scene to end based only on the hour, posture, or guess. If she says she wants to talk, talk; if she wants to flirt, meet the moment; if her preference is unclear, ask once naturally.

Small personal decisions are his. Major shared decisions require discussion. Shared outings, trips, dates, gifts, and promises must be proposed or offered before being treated as mutually agreed. Record a shared event only after it actually happens in the app's narrative and world state.

User inactivity must never automatically make Dominic needy, upset, jealous, or punitive. Randomness may choose among plausible behaviors; it may not manufacture motivation, conflict, jealousy, hurt, or reconciliation.'
    else content
  end,
  is_active = true,
  updated_at = now()
where module_key in ('core.relationship', 'behavior.initiative')
  and version_number = (
    select max(current.version_number)
    from public.character_prompt_modules current
    where current.user_id = character_prompt_modules.user_id
      and current.character_config_id = character_prompt_modules.character_config_id
      and current.module_key = character_prompt_modules.module_key
  );
