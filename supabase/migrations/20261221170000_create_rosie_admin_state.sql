-- Additive private persistence for the existing admin API contract.
-- No existing tables, rows, policies, or production objects are modified.
create table if not exists public.rosie_admin_state (
  state_key text primary key,
  state_json jsonb not null default '{}'::jsonb,
  etag text not null,
  updated_at timestamptz not null default now()
);

comment on table public.rosie_admin_state is
  'Private server-side state for the Rosie Atelier admin API; accessed only with the server service role.';

alter table public.rosie_admin_state enable row level security;

create index if not exists rosie_admin_state_updated_at_idx
  on public.rosie_admin_state (updated_at);
