-- Fix push-token registration when one Android device is used by multiple KAMPRO accounts.
-- The token remains unique per physical device; ownership moves to the currently authenticated account.
create or replace function public.register_push_token(
  p_token text,
  p_platform text,
  p_provider text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if nullif(trim(p_token), '') is null then
    raise exception 'Push token is required';
  end if;
  if p_platform not in ('android', 'ios') then
    raise exception 'Unsupported push platform';
  end if;
  if p_provider not in ('fcm', 'expo') then
    raise exception 'Unsupported push provider';
  end if;

  insert into public.push_tokens(user_id, token, platform, provider, updated_at)
  values (auth.uid(), p_token, p_platform, p_provider, now())
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        provider = excluded.provider,
        updated_at = now();
end;
$$;

revoke all on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;
