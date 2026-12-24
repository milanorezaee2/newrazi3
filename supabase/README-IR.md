# وضعیت واقعی پروژهٔ Supabase رزی

پروژه: `wspaerzwzejcyorrszga` — آدرس API:
`https://wspaerzwzejcyorrszga.supabase.co`

## جدول‌ها (همان‌طور که در پروژه ساخته شده)

| جدول | ساختار | نکته |
|---|---|---|
| `rosie_content` | `id text` · `state_json jsonb` · `etag text` · `updated_at` | یک ردیف با `id = 'site'` که کل محتوای سایت در `state_json` است |
| `rosie_profiles` | `id uuid` · `name` · `email` · `role` · `artist_id` · `method` · `source` · `created_at` | کاربر مدیر: `milpardi41@gmail.com` با `role = admin` |
| `rosie_reservations` | `id text` · `event_slug` · `event_type` · `event_title jsonb` · `starts_at` · `user_id` · `name` · `email` · `status` · `payment_required` · `access_granted` · `source` · `created_at` | ثبت‌نام دوره‌ها |
| `rosie_webinar_rooms` | `slug text` · `data jsonb` · `updated_at` | اتاق وبینار |
| `rosie_admin_state` | `state_key` · `state_json` · `etag` · `updated_at` | فقط سرور (بدون دسترسی عمومی) |

Storage: باکت **`rosie-media`** (عمومی برای خواندن، نوشتن فقط مدیر) و **`rosie-private`** (خصوصی، فقط مدیر).

توابع دیتابیس: `is_rosie_admin()` · `rosie_read_admin_content()` · `rosie_save_admin_content(...)` · `handle_rosie_new_user()`

## کد سایت که به این ساختار وصل شده

| فایل | کار |
|---|---|
| `src/lib/supabase/client.ts` | ساخت کلاینت از `VITE_SUPABASE_URL` و `VITE_SUPABASE_PUBLISHABLE_KEY` |
| `src/lib/supabase/content.ts` | خواندن `rosie_content` + پروفایل + رزروها |
| `src/vite/content-store.tsx` | اگر Supabase تنظیم باشد از آن می‌خواند، وگرنه از `/api/content/public` |
| `src/lib/supabase/auth.ts` | ورود/ثبت‌نام/خروج/لینک ایمیل |
| `src/lib/supabase/enroll.ts` | ثبت‌نام دوره → `rosie_reservations` |
| `src/lib/supabase/intake.ts` | فهرست «ورودی‌ها» + تغییر وضعیت رزرو |
| `src/lib/supabase/admin.ts` | خواندن/ذخیرهٔ محتوا با RPC |
| `src/lib/supabase/media.ts` | آپلود تصویر و ویدیو + فهرست رسانه |
| `src/lib/supabase/public-projection.ts` | حذف فیلدهای خصوصی قبل از نوشتن نسخهٔ عمومی |

## فایل‌های SQL

| فایل | وضعیت |
|---|---|
| `003_policies_pending.sql` | اجرا شد ✅ |
| `migrations/20261224140000_rosie_admin_rpc_and_grants.sql` | اجرا شد ✅ (RPCها، دسترسی‌ها، سیاست‌ها) |

## کارهای باقی‌مانده

| # | مورد | وضعیت |
|---|---|---|
| ۱ | اتاق زندهٔ وبینار | ✅ روی `rosie_webinar_signal` (بدون Edge Function) |
| ۲ | کتاب PDF با کنترل دسترسی | ✅ باکت `rosie-private` + لینک امضاشده |
| ۳ | آپلود کتاب از پنل | ✅ |
| ۴ | ورود با گوگل | کد آماده است؛ فقط Client ID/Secret گوگل در Supabase لازم است |
| ۵ | کد ۶ رقمی ایمیل | قالب ایمیل Supabase کد ندارد → ورود با لینک ایمیل |
