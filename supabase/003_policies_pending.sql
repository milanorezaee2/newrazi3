-- ═══════════════════════════════════════════════════════════════════════════
-- تکمیل سیاست‌های جاافتاده — روی پروژهٔ wspaerzwzejcyorrszga
-- اجرا: Supabase Dashboard → SQL Editor → Paste → Run
-- این فایل فقط «اضافه» می‌کند؛ هیچ داده‌ای را پاک نمی‌کند.
-- ═══════════════════════════════════════════════════════════════════════════

-- ۱) تابع کمکی: آیا کاربر جاری مدیر است؟
create or replace function public.rosie_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.rosie_profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- ۲) ثبت‌نام دوره و رویداد باید برای بازدیدکنندهٔ بدون حساب هم کار کند
drop policy if exists rosie_reservations_public_insert on public.rosie_reservations;
create policy rosie_reservations_public_insert on public.rosie_reservations
  for insert to anon, authenticated
  with check (true);

-- ۳) مدیر باید بتواند وضعیت رزرو را عوض کند (تأیید پرداخت، دادن دسترسی)
drop policy if exists rosie_reservations_admin_update on public.rosie_reservations;
create policy rosie_reservations_admin_update on public.rosie_reservations
  for update to authenticated
  using (public.rosie_is_admin())
  with check (public.rosie_is_admin());

-- ۴) مدیر باید همهٔ پروفایل‌ها را ببیند
drop policy if exists rosie_profiles_admin_read on public.rosie_profiles;
create policy rosie_profiles_admin_read on public.rosie_profiles
  for select to authenticated
  using (public.rosie_is_admin());

-- ۵) نوشتن محتوا فقط برای مدیر
drop policy if exists rosie_content_admin_write on public.rosie_content;
create policy rosie_content_admin_write on public.rosie_content
  for all to authenticated
  using (public.rosie_is_admin())
  with check (public.rosie_is_admin());
