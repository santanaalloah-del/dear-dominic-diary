alter table public.messages add column if not exists reply_context jsonb;
alter table public.messages add column if not exists attachment_context jsonb;
create table if not exists public.message_reactions (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_key text not null,
  emoji text not null check (emoji in ('❤️','👍','😂','😮','😢','🙏')),
  target jsonb not null check (jsonb_typeof(target) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (user_id,message_key)
);
alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon;
grant select,insert,update,delete on public.message_reactions to authenticated;
grant all on public.message_reactions to service_role;
create policy "Own reactions only" on public.message_reactions for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index if not exists message_reactions_user_recent on public.message_reactions(user_id,updated_at desc);

