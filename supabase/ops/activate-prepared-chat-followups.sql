-- Apply only during the approved coordinated release.
-- The runner delivers prepared chat_followup rows created by clever-service.
-- It does not call a second model or use the daily AI opportunity scheduler.
DO $$
DECLARE
  runner_job_id bigint;
  scheduler_job_id bigint;
BEGIN
  SELECT jobid INTO runner_job_id
  FROM cron.job
  WHERE jobname = 'proactive-brain-runner';

  IF runner_job_id IS NULL THEN
    RAISE EXCEPTION 'Expected cron job proactive-brain-runner was not found';
  END IF;

  PERFORM cron.alter_job(runner_job_id, active := true);

  SELECT jobid INTO scheduler_job_id
  FROM cron.job
  WHERE jobname = 'proactive-scheduler-daily';

  IF scheduler_job_id IS NOT NULL THEN
    PERFORM cron.alter_job(scheduler_job_id, active := false);
  END IF;
END
$$;
