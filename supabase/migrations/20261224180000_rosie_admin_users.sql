-- ── بخش «کاربران» در پنل ادمین ──────────────────────────────────────────────
-- فهرست حساب‌های ثبت‌شده + تغییر نقش (ارتقا به ادمین / حذف دسترسی ادمین).
-- هر دو تابع SECURITY DEFINER هستند و اول با is_rosie_admin() اجازه می‌گیرند.

create or replace function public.rosie_admin_list_users()
returns table (
  id uuid,
  email text,
  name text,
  role text,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_rosie_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  return query
    select
      u.id,
      coalesce(u.email, '')::text as email,
      coalesce(
        nullif(p.name, ''),
        nullif(u.raw_user_meta_data->>'name', ''),
        split_part(coalesce(u.email, ''), '@', 1)
      )::text as name,
      coalesce(p.role, 'user')::text as role,
      u.created_at,
      u.last_sign_in_at
    from auth.users u
    left join public.rosie_profiles p on p.id = u.id
    where u.deleted_at is null
    order by u.created_at desc;
end;
$$;

revoke all on function public.rosie_admin_list_users() from public;
grant execute on function public.rosie_admin_list_users() to authenticated;

create or replace function public.rosie_admin_set_role(p_id uuid, p_role text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.is_rosie_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  if p_role not in ('user', 'artist', 'admin') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;

  -- ادمین نمی‌تواند نقش خودش را پایین بیاورد (قفل‌شدن پنل)
  if p_id = v_actor and p_role <> 'admin' then
    raise exception 'cannot_demote_self' using errcode = '22023';
  end if;

  insert into public.rosie_profiles (id, name, email, role)
  select
    u.id,
    coalesce(u.raw_user_meta_data->>'name', ''),
    coalesce(u.email, ''),
    p_role
  from auth.users u
  where u.id = p_id
  on conflict (id) do update set role = excluded.role;

  if not found then
    raise exception 'user_not_found' using errcode = '22023';
  end if;

  return true;
end;
$$;

revoke all on function public.rosie_admin_set_role(uuid, text) from public;
grant execute on function public.rosie_admin_set_role(uuid, text) to authenticated;
