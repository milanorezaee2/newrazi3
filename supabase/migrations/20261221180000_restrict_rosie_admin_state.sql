-- Keep the shared admin-state document server-only.
-- RLS remains enabled with no policies for anon/authenticated; the service role
-- is the only API role that needs table privileges for the trusted server adapter.
alter table public.rosie_admin_state enable row level security;
revoke all on table public.rosie_admin_state from public, anon, authenticated;
grant select, insert, update, delete on table public.rosie_admin_state to service_role;
