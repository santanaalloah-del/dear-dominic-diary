
create or replace function public.reserve_voice_tts_chars(p_chars integer)
returns table(allowed boolean, used_chars integer, hard_cap_chars integer)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_month date := date_trunc('month', timezone('utc', now()))::date;
  v_used integer;
  v_cap integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if p_chars is null or p_chars <= 0 then
    return query select false, 0, 12000;
    return;
  end if;

  insert into public.voice_tts_usage as usage_row
    (user_id, month_start, used_chars, hard_cap_chars, updated_at)
  values (v_uid, v_month, 0, 12000, now())
  on conflict (user_id) do update
  set
    month_start = case
      when usage_row.month_start <> v_month then excluded.month_start
      else usage_row.month_start
    end,
    used_chars = case
      when usage_row.month_start <> v_month then 0
      else usage_row.used_chars
    end,
    updated_at = now();

  select vtu.used_chars, vtu.hard_cap_chars
  into v_used, v_cap
  from public.voice_tts_usage as vtu
  where vtu.user_id = v_uid
  for update;

  if v_used + p_chars > v_cap then
    return query select false, v_used, v_cap;
    return;
  end if;

  update public.voice_tts_usage as vtu
  set used_chars = vtu.used_chars + p_chars,
      updated_at = now()
  where vtu.user_id = v_uid
  returning vtu.used_chars, vtu.hard_cap_chars
  into v_used, v_cap;

  return query select true, v_used, v_cap;
end;
$$;

create or replace function public.refund_voice_tts_chars(p_chars integer)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_month date := date_trunc('month', timezone('utc', now()))::date;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if p_chars is null or p_chars <= 0 then
    return;
  end if;

  update public.voice_tts_usage as vtu
  set used_chars = greatest(0, vtu.used_chars - p_chars),
      updated_at = now()
  where vtu.user_id = v_uid
    and vtu.month_start = v_month;
end;
$$;

revoke all on function public.reserve_voice_tts_chars(integer) from public;
grant execute on function public.reserve_voice_tts_chars(integer) to authenticated;
revoke all on function public.refund_voice_tts_chars(integer) from public;
grant execute on function public.refund_voice_tts_chars(integer) to authenticated;

