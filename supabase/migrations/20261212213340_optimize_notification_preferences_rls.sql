-- Preserve the existing per-user access model while evaluating auth.uid() once per statement.
drop policy if exists "Users can read their own notification preferences"
  on public.notification_preferences;
create policy "Users can read their own notification preferences"
  on public.notification_preferences
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can insert their own notification preferences"
  on public.notification_preferences;
create policy "Users can insert their own notification preferences"
  on public.notification_preferences
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update their own notification preferences"
  on public.notification_preferences;
create policy "Users can update their own notification preferences"
  on public.notification_preferences
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));