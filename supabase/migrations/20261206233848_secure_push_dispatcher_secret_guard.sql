
create or replace function public.verify_push_dispatch_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from vault.decrypted_secrets s
    where s.name = 'push_dispatch_secret'
      and s.decrypted_secret = p_secret
  );
$$;

revoke all on function public.verify_push_dispatch_secret(text) from public;
revoke all on function public.verify_push_dispatch_secret(text) from anon;
revoke all on function public.verify_push_dispatch_secret(text) from authenticated;
grant execute on function public.verify_push_dispatch_secret(text) to service_role;

