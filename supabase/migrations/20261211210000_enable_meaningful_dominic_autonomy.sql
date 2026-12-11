-- Re-enable Dominic's single optional daily proactive opportunity.
-- Brain2 may skip when there is no personal reason; it only writes a diary page
-- when new persisted lived events exist since the previous page.
UPDATE cron.job
SET active = true
WHERE command LIKE '%/functions/v1/proactive-scheduler%';

-- Retire queued state-change check-ins: they are not meaningful life events
-- and must not turn into routine AI messages.
UPDATE public.proactive_events
SET status = 'cancelled',
    processed_at = now(),
    decision_reason = 'routine_state_checkins_retired'
WHERE event_type = 'dominic_state_checkin'
  AND status = 'pending';
