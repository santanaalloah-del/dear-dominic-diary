
ALTER FUNCTION public.update_conversation_timestamp() SET search_path = public, pg_temp;
ALTER FUNCTION public.match_memories(extensions.vector, uuid, integer) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.validate_character_action_agency(text, boolean) SET search_path = pg_catalog, public, pg_temp;

