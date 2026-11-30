-- KAMPRO private voice calling (experimental branch only)
-- Signalling is stored separately from chat messages; no phone numbers are exposed.
create table if not exists public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_id uuid not null references auth.users(id) on delete cascade,
  callee_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'ringing'
    check (status in ('ringing','accepted','rejected','ended','missed','failed')),
  offer jsonb,
  answer jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint call_sessions_distinct_participants check (caller_id <> callee_id)
);

create index if not exists call_sessions_caller_recent_idx
  on public.call_sessions(caller_id, created_at desc);
create index if not exists call_sessions_callee_recent_idx
  on public.call_sessions(callee_id, created_at desc);

create table if not exists public.call_signals (
  id bigint generated always as identity primary key,
  call_id uuid not null references public.call_sessions(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null check (signal_type in ('ice_candidate')),
  payload jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists call_signals_call_idx on public.call_signals(call_id, id);

alter table public.call_sessions enable row level security;
alter table public.call_signals enable row level security;

drop policy if exists "call participants can read sessions" on public.call_sessions;
create policy "call participants can read sessions" on public.call_sessions
for select to authenticated
using (auth.uid() = caller_id or auth.uid() = callee_id);

drop policy if exists "connected customer can start call" on public.call_sessions;
create policy "connected customer can start call" on public.call_sessions
for insert to authenticated
with check (
  caller_id = auth.uid()
  and status = 'ringing'
  and exists (
    select 1 from public.conversations c
    join public.professional_connections pc
      on pc.customer_id = c.customer_id and pc.professional_id = c.professional_id
    where c.id = conversation_id
      and (
        (c.customer_id = caller_id and c.professional_id = callee_id)
        or (c.professional_id = caller_id and c.customer_id = callee_id)
      )
      and pc.expires_at > now()
  )
);

drop policy if exists "call participants can update sessions" on public.call_sessions;
create policy "call participants can update sessions" on public.call_sessions
for update to authenticated
using (auth.uid() = caller_id or auth.uid() = callee_id)
with check (auth.uid() = caller_id or auth.uid() = callee_id);

drop policy if exists "call participants can read signals" on public.call_signals;
create policy "call participants can read signals" on public.call_signals
for select to authenticated
using (exists (
  select 1 from public.call_sessions cs
  where cs.id = call_id and (cs.caller_id = auth.uid() or cs.callee_id = auth.uid())
));

drop policy if exists "call participants can send signals" on public.call_signals;
create policy "call participants can send signals" on public.call_signals
for insert to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.call_sessions cs
    where cs.id = call_id and cs.status in ('ringing','accepted')
      and (cs.caller_id = auth.uid() or cs.callee_id = auth.uid())
  )
);

grant select, insert, update on public.call_sessions to authenticated;
grant select, insert on public.call_signals to authenticated;
grant usage, select on sequence public.call_signals_id_seq to authenticated;

drop trigger if exists call_sessions_updated_at on public.call_sessions;
create trigger call_sessions_updated_at
before update on public.call_sessions
for each row execute function public.set_updated_at();

alter publication supabase_realtime add table public.call_sessions;
alter publication supabase_realtime add table public.call_signals;
