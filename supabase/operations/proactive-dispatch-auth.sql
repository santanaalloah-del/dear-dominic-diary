-- Operational configuration for the two internal proactive Edge Function callers.
-- The functions verify this Vault-backed header through verify_push_dispatch_secret.
-- Safe to rerun: jobs already containing the header are left unchanged.

DO $$
DECLARE
  job record;
  updated_command text;
  anchor text := '''Authorization'', ''Bearer '' || (select decrypted_secret from vault.decrypted_secrets where name = ''publishable_key'')';
  replacement text := '''Authorization'', ''Bearer '' || (select decrypted_secret from vault.decrypted_secrets where name = ''publishable_key''), ''x-push-dispatch-secret'', (select decrypted_secret from vault.decrypted_secrets where name = ''push_dispatch_secret'')';
BEGIN
  IF NOT public.verify_push_dispatch_secret(
    (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'push_dispatch_secret')
  ) THEN
    RAISE EXCEPTION 'Vault push dispatch secret is missing or invalid';
  END IF;

  FOR job IN
    SELECT jobid, command
    FROM cron.job
    WHERE jobname IN ('proactive-scheduler-daily', 'proactive-brain-runner')
  LOOP
    IF position('push_dispatch_secret' IN job.command) = 0 THEN
      updated_command := replace(job.command, anchor, replacement);
      IF updated_command = job.command THEN
        RAISE EXCEPTION 'Could not add internal header to cron job %', job.jobid;
      END IF;
      PERFORM cron.alter_job(job_id := job.jobid, command := updated_command);
    END IF;
  END LOOP;
END
$$;

SELECT
  jobname,
  position('push_dispatch_secret' IN command) > 0 AS has_internal_secret_header
FROM cron.job
WHERE jobname IN ('proactive-scheduler-daily', 'proactive-brain-runner')
ORDER BY jobname;
