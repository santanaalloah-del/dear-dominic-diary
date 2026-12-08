create or replace function public.claim_photo_job(p_request_id uuid, p_user_id uuid)
returns boolean
language plpgsql security definer set search_path=public
as $$
declare claimed uuid;
begin
 if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
 update public.photo_generation_requests
 set status='generating', updated_at=now(),error_message=null
 where id=p_request_id and user_id=p_user_id and status='queued'
 returning id into claimed;
 return claimed is not null;
end $$;
revoke all on function public.claim_photo_job(uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_photo_job(uuid,uuid) to service_role;
