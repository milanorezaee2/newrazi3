-- Preserve the existing CMS document as one versioned JSONB record before
-- considering any relational normalization. The browser never gets direct
-- access; only trusted server/Edge Function code using service_role may read
-- or write this table.
create table if not exists public.site_content_store (
  id text primary key default 'primary' check (id = 'primary'),
  etag text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.site_content_store enable row level security;
revoke all on table public.site_content_store from public, anon, authenticated;
grant select, insert, update, delete on table public.site_content_store to service_role;

-- Atomic compare-and-set equivalent to the current Redis ETag behavior.
-- The advisory lock also serializes the first insert when no row exists yet.
create or replace function public.compare_and_set_site_content(
  p_expected_etag text,
  p_next_etag text,
  p_next_data jsonb
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_current_etag text;
begin
  perform pg_advisory_xact_lock(hashtextextended('site_content_store:primary', 0));

  select etag
    into v_current_etag
    from public.site_content_store
   where id = 'primary'
   for update;

  if not found then
    if p_expected_etag is not null then
      return false;
    end if;
    insert into public.site_content_store (id, etag, data, updated_at)
    values ('primary', p_next_etag, p_next_data, now());
    return true;
  end if;

  if v_current_etag is distinct from p_expected_etag then
    return false;
  end if;

  update public.site_content_store
     set etag = p_next_etag,
         data = p_next_data,
         updated_at = now()
   where id = 'primary';
  return true;
end;
$function$;

revoke all on function public.compare_and_set_site_content(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.compare_and_set_site_content(text, text, jsonb) to service_role;
