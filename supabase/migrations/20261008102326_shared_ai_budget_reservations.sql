create table if not exists public.ai_budget_months (
  month_start date primary key,
  limit_usd numeric(12,6) not null default 10.000000,
  committed_usd numeric(12,6) not null default 0,
  reserved_usd numeric(12,6) not null default 0,
  updated_at timestamptz not null default now(),
  constraint ai_budget_nonnegative check (committed_usd >= 0 and reserved_usd >= 0 and limit_usd >= 0)
);
create table if not exists public.ai_budget_reservations (
  id uuid primary key default gen_random_uuid(),
  month_start date not null references public.ai_budget_months(month_start),
  source text not null,
  estimated_usd numeric(12,6) not null check (estimated_usd > 0),
  actual_usd numeric(12,6),
  status text not null default 'reserved' check (status in ('reserved','settled','released')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
alter table public.ai_budget_months enable row level security;
alter table public.ai_budget_reservations enable row level security;
revoke all on public.ai_budget_months from anon,authenticated;
revoke all on public.ai_budget_reservations from anon,authenticated;
create or replace function public.reserve_ai_budget(p_source text,p_estimated_usd numeric)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_month date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date; v_id uuid;
begin
 if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
 if p_estimated_usd <= 0 or p_estimated_usd > 10 then raise exception 'invalid estimate'; end if;
 insert into public.ai_budget_months(month_start) values(v_month) on conflict do nothing;
 update public.ai_budget_months set reserved_usd=reserved_usd+p_estimated_usd,updated_at=now()
 where month_start=v_month and committed_usd+reserved_usd+p_estimated_usd <= limit_usd;
 if not found then return null; end if;
 insert into public.ai_budget_reservations(month_start,source,estimated_usd)
 values(v_month,p_source,p_estimated_usd) returning id into v_id;
 return v_id;
end $$;
create or replace function public.settle_ai_budget(p_id uuid,p_actual_usd numeric default null)
returns void language plpgsql security definer set search_path=public as $$
declare v_row public.ai_budget_reservations%rowtype; v_actual numeric;
begin
 if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
 select * into v_row from public.ai_budget_reservations where id=p_id for update;
 if not found or v_row.status <> 'reserved' then return; end if;
 v_actual := greatest(0,least(coalesce(p_actual_usd,v_row.estimated_usd),v_row.estimated_usd));
 update public.ai_budget_months set reserved_usd=reserved_usd-v_row.estimated_usd,committed_usd=committed_usd+v_actual,updated_at=now() where month_start=v_row.month_start;
 update public.ai_budget_reservations set status='settled',actual_usd=v_actual,settled_at=now() where id=p_id;
end $$;
create or replace function public.release_ai_budget(p_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_row public.ai_budget_reservations%rowtype;
begin
 if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
 select * into v_row from public.ai_budget_reservations where id=p_id for update;
 if not found or v_row.status <> 'reserved' then return; end if;
 update public.ai_budget_months set reserved_usd=reserved_usd-v_row.estimated_usd,updated_at=now() where month_start=v_row.month_start;
 update public.ai_budget_reservations set status='released',settled_at=now() where id=p_id;
end $$;
revoke all on function public.reserve_ai_budget(text,numeric) from public,anon,authenticated;
revoke all on function public.settle_ai_budget(uuid,numeric) from public,anon,authenticated;
revoke all on function public.release_ai_budget(uuid) from public,anon,authenticated;
grant execute on function public.reserve_ai_budget(text,numeric) to service_role;
grant execute on function public.settle_ai_budget(uuid,numeric) to service_role;
grant execute on function public.release_ai_budget(uuid) to service_role;
