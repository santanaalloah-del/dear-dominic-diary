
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

  insert into public.voice_tts_usage(user_id, month_start, used_chars, hard_cap_chars, updated_at)
  values (v_uid, v_month, 0, 12000, now())
  on conflict (user_id) do update
  set
    month_start = case
      when public.voice_tts_usage.month_start <> v_month then excluded.month_start
      else public.voice_tts_usage.month_start
    end,
    used_chars = case
      when public.voice_tts_usage.month_start <> v_month then 0
      else public.voice_tts_usage.used_chars
    end,
    updated_at = now();

  select used_chars, hard_cap_chars
  into v_used, v_cap
  from public.voice_tts_usage
  where user_id = v_uid
  for update;

  if v_used + p_chars > v_cap then
    return query select false, v_used, v_cap;
    return;
  end if;

  update public.voice_tts_usage
  set used_chars = used_chars + p_chars,
      updated_at = now()
  where user_id = v_uid
  returning public.voice_tts_usage.used_chars,
            public.voice_tts_usage.hard_cap_chars
  into v_used, v_cap;

  return query select true, v_used, v_cap;
end;
$$;

revoke all on function public.reserve_voice_tts_chars(integer) from public;
grant execute on function public.reserve_voice_tts_chars(integer) to authenticated;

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

  update public.voice_tts_usage
  set used_chars = greatest(0, used_chars - p_chars),
      updated_at = now()
  where user_id = v_uid
    and month_start = v_month;
end;
$$;

revoke all on function public.refund_voice_tts_chars(integer) from public;
grant execute on function public.refund_voice_tts_chars(integer) to authenticated;

