-- Applied to the production Supabase project on 2026-12-07.
-- The migration record is reconciled metadata-only; the SQL below is not
-- re-executed against production during this reconciliation.
-- Phase 1 targeted hardening.
-- These changes are additive/semantics-preserving and contain no application-row updates.

-- The frontend uses the authenticated client for its own proactive_events.
-- RLS already has an owner-only policy (user_id = auth.uid()); these grants
-- make that policy usable without exposing another user's rows.
GRANT SELECT, INSERT, UPDATE ON TABLE public.proactive_events TO authenticated;
GRANT USAGE ON SEQUENCE public.proactive_events_id_seq TO authenticated;

-- Supabase's RLS initplan recommendation: auth.uid() is request-scoped, not
-- row-scoped. Wrap it in a scalar subquery so PostgreSQL can evaluate it once.
-- The replacement preserves existing policy predicates and is safe to rerun.
DO $$
DECLARE
  pol record;
  new_using text;
  new_check text;
  ddl text;
  marker constant text := '__AUTH_UID_ALREADY_WRAPPED__';
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        coalesce(qual, '') ILIKE '%auth.uid()%'
        OR coalesce(with_check, '') ILIKE '%auth.uid()%'
      )
  LOOP
    new_using := pol.qual;
    new_check := pol.with_check;

    IF new_using IS NOT NULL THEN
      new_using := regexp_replace(new_using, '\(\s*select\s+auth\.uid\(\)(\s+as\s+[[:alnum:]_]+)?\s*\)', marker, 'gi');
      new_using := regexp_replace(new_using, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
      new_using := replace(new_using, marker, '(select auth.uid())');
    END IF;

    IF new_check IS NOT NULL THEN
      new_check := regexp_replace(new_check, '\(\s*select\s+auth\.uid\(\)(\s+as\s+[[:alnum:]_]+)?\s*\)', marker, 'gi');
      new_check := regexp_replace(new_check, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
      new_check := replace(new_check, marker, '(select auth.uid())');
    END IF;

    ddl := format('ALTER POLICY %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    IF new_using IS NOT NULL THEN
      ddl := ddl || format(' USING (%s)', new_using);
    END IF;
    IF new_check IS NOT NULL THEN
      ddl := ddl || format(' WITH CHECK (%s)', new_check);
    END IF;

    EXECUTE ddl;
  END LOOP;
END
$$;

-- These indexes support the actual high-frequency Chat and budget query shapes.
-- IF NOT EXISTS makes the operations script safe to rerun.
CREATE INDEX IF NOT EXISTS messages_user_created_at_idx
  ON public.messages (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS messages_user_conversation_created_at_idx
  ON public.messages (user_id, conversation_id, created_at DESC, id);

CREATE INDEX IF NOT EXISTS messages_conversation_created_at_idx
  ON public.messages (conversation_id, created_at DESC, id);

CREATE INDEX IF NOT EXISTS ai_budget_reservations_month_source_status_idx
  ON public.ai_budget_reservations (month_start, source, status);
