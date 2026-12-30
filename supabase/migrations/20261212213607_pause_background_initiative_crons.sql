-- Keep only the delivery-only dispatcher running. Background AI authoring
-- is paused; messages drafted during active Chat remain deliverable.
do $$
declare
  scheduler_job_id bigint;
  brain_runner_job_id bigint;
begin
  select jobid into scheduler_job_id
  from cron.job
  where jobname = 'proactive-scheduler-daily'
  limit 1;

  if scheduler_job_id is not null then
    perform cron.alter_job(job_id := scheduler_job_id, active := false);
  end if;

  select jobid into brain_runner_job_id
  from cron.job
  where jobname = 'proactive-brain-runner'
  limit 1;

  if brain_runner_job_id is not null then
    perform cron.alter_job(job_id := brain_runner_job_id, active := false);
  end if;
end $$;

update public.proactive_events
set status = 'cancelled',
    processed_at = now(),
    decision_reason = 'background_ai_initiatives_paused_by_product_policy'
where status = 'pending'
  and event_type in ('conversation_opportunity', 'dominic_state_checkin', 'life_consequence');