
create table if not exists public.voice_tts_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  month_start date not null,
  used_chars integer not null default 0 check (used_chars >= 0),
  hard_cap_chars integer not null default 12000 check (hard_cap_chars > 0),
  updated_at timestamptz not null default now()
);

alter table public.voice_tts_usage enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='voice_tts_usage'
      and policyname='Users can read own voice usage'
  ) then
    create policy "Users can read own voice usage"
      on public.voice_tts_usage
      for select
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

grant select on public.voice_tts_usage to authenticated;

