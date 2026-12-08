create or replace function public.settle_ai_budget(p_id uuid, p_actual_usd numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_row public.ai_budget_reservations%rowtype; v_actual numeric;
begin
 if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
 select * into v_row from public.ai_budget_reservations where id=p_id for update;
 if not found or v_row.status <> 'reserved' then return; end if;
 v_actual := greatest(0, coalesce(p_actual_usd,v_row.estimated_usd));
 update public.ai_budget_months
 set reserved_usd=greatest(0,reserved_usd-v_row.estimated_usd),
     committed_usd=committed_usd+v_actual, updated_at=now()
 where month_start=v_row.month_start;
 update public.ai_budget_reservations set status='settled',actual_usd=v_actual,settled_at=now() where id=p_id;
end $$;
