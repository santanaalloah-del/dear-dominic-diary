
grant insert, update on table public.voice_tts_usage to authenticated;

drop policy if exists "Users can insert own voice usage" on public.voice_tts_usage;
create policy "Users can insert own voice usage"
on public.voice_tts_usage
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own voice usage" on public.voice_tts_usage;
create policy "Users can update own voice usage"
on public.voice_tts_usage
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

