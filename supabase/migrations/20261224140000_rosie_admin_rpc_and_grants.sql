-- ─────────────────────────────────────────────────────────────────────────────
-- 2026-12-24 — RPCهای پنل ادمین + دسترسی‌های جدول‌ها
--
-- این فایل همان تغییراتی است که روی پروژهٔ wspaerzwzejcyorrszga اعمال شد.
-- اجرای دوباره‌اش بی‌خطر است (همه چیز idempotent است).
--
-- خلاصهٔ تغییر:
--   1) rosie_read_admin_content()  ← خواندن سند کامل محتوا (فقط ادمین)
--   2) rosie_save_admin_content()  ← SECURITY DEFINER شد + بررسی ادمین بودن
--      (قبلاً SECURITY INVOKER بود و RLS روی rosie_admin_state باعث می‌شد
--       هر ذخیره «تعارض etag» برگرداند)
--   3) GRANT/REVOKE: anon فقط SELECT روی rosie_content؛ INSERT روی رزروها
--   4) سیاست خواندن ادمین روی rosie_profiles
--   5) سیاست نوشتن rosie_content محدود به is_rosie_admin()
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.rosie_read_admin_content()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  payload jsonb;
begin
  if not public.is_rosie_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  select state_json into payload
    from public.rosie_admin_state
   where state_key = 'content';

  return payload;
end;
$$;

create or replace function public.rosie_save_admin_content(
  p_expected_etag text,
  p_next_etag text,
  p_admin_state jsonb,
  p_public_state jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_rows integer;
begin
  if not public.is_rosie_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  if p_expected_etag is null
     or p_next_etag is null
     or p_admin_state->>'etag' is distinct from p_next_etag
     or jsonb_typeof(p_admin_state->'data') is distinct from 'object'
     or jsonb_typeof(p_public_state) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'invalid_content_payload';
  end if;

  update public.rosie_admin_state
     set state_json = p_admin_state,
         etag = p_next_etag,
         updated_at = pg_catalog.now()
   where state_key = 'content'
     and etag = p_expected_etag;
  get diagnostics changed_rows = row_count;
  if changed_rows <> 1 then
    return false;               -- تعارض: کس دیگری زودتر ذخیره کرده
  end if;

  insert into public.rosie_content (id, state_json, etag, updated_at)
  values ('site', p_public_state, p_next_etag, pg_catalog.now())
  on conflict (id) do update
     set state_json = excluded.state_json,
         etag = excluded.etag,
         updated_at = excluded.updated_at;

  return true;
end;
$$;

revoke execute on function public.rosie_read_admin_content() from anon;
revoke execute on function public.rosie_save_admin_content(text, text, jsonb, jsonb) from anon;
grant execute on function public.rosie_read_admin_content() to authenticated;
grant execute on function public.rosie_save_admin_content(text, text, jsonb, jsonb) to authenticated;

-- محتوا: مرورگر فقط می‌خواند؛ نوشتن از طریق RPC انجام می‌شود.
revoke all on table public.rosie_content from anon, authenticated;
grant select on table public.rosie_content to anon, authenticated;

-- رزروها: بازدیدکننده ثبت‌نام می‌کند، ادمین وضعیت را تغییر می‌دهد.
grant insert on table public.rosie_reservations to anon, authenticated;
grant update on table public.rosie_reservations to authenticated;

drop policy if exists rosie_content_admin_write on public.rosie_content;
create policy rosie_content_admin_write on public.rosie_content
  for all to authenticated
  using (public.is_rosie_admin())
  with check (public.is_rosie_admin());

drop policy if exists rosie_profiles_admin_read on public.rosie_profiles;
create policy rosie_profiles_admin_read on public.rosie_profiles
  for select to authenticated
  using (public.is_rosie_admin());

-- سیاست‌های RLS از is_rosie_admin() استفاده می‌کنند؛ اگر anon اجازهٔ اجرا نداشته
-- باشد، حتی خواندن رزروهای خودش هم با «permission denied for function» می‌شکند.
grant execute on function public.is_rosie_admin() to anon, authenticated;
