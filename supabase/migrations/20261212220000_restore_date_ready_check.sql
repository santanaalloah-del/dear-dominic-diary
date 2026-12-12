-- Date readiness is a deterministic database transition, not background AI.
-- Keep scheduled Dates moving to "ready" without re-enabling Dominic's retired
-- physical Life Loop or any background AI authoring jobs.
do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id
  from cron.job
  where jobname = 'diario-date-ready-check'
  limit 1;

  if v_job_id is not null then
    perform cron.alter_job(job_id := v_job_id, active := true);
  end if;
end
$$;
