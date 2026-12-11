-- Apply only during the approved coordinated release.
-- The runner delivers prepared chat_followup rows created by clever-service.
-- It does not call a second model or use the daily AI opportunity scheduler.
DO $$
BEGIN
  UPDATE cron.job
  SET active = true
  WHERE jobname = 'proactive-brain-runner';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expected cron job proactive-brain-runner was not found';
  END IF;

  UPDATE cron.job
  SET active = false
  WHERE jobname = 'proactive-scheduler-daily';
END
$$;
