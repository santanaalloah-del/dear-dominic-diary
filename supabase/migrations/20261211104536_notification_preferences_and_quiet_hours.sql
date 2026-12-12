create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  push_enabled boolean not null default false,
  quiet_hours_enabled boolean not null default true,
  quiet_hours_start time not null default time '22:00',
  quiet_hours_end time not null default time '07:00',
  time_zone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_preferences_quiet_hours_distinct
    check (quiet_hours_start <> quiet_hours_end)
);

alter table public.notification_preferences enable row level security;

drop policy if exists "Users can read their own notification preferences"
  on public.notification_preferences;
create policy "Users can read their own notification preferences"
  on public.notification_preferences
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own notification preferences"
  on public.notification_preferences;
create policy "Users can insert their own notification preferences"
  on public.notification_preferences
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own notification preferences"
  on public.notification_preferences;
create policy "Users can update their own notification preferences"
  on public.notification_preferences
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.notification_preferences to authenticated;
grant all on public.notification_preferences to service_role;

-- Preserve explicit opt-in already recorded by active OneSignal devices.
insert into public.notification_preferences (user_id, push_enabled)
select distinct user_id, true
from public.push_devices
where is_active = true and platform = 'onesignal_web'
on conflict (user_id) do nothing;
