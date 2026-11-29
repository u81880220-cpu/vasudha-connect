-- Distinguish native Firebase tokens from legacy Expo push tokens.
-- Existing rows remain provider='expo'; no current token is deleted.
alter table public.push_tokens
  add column if not exists provider text not null default 'expo';

alter table public.push_tokens
  drop constraint if exists push_tokens_provider_check;
alter table public.push_tokens
  add constraint push_tokens_provider_check
  check (provider in ('expo','fcm'));

create index if not exists push_tokens_user_provider_idx
  on public.push_tokens(user_id, provider);
