# تحویل پروژه به نشست / سازندهٔ بعدی

این فایل برای این است که اگر مخزن را از GitHub کلون کردی، بدانی چه چیزی کجاست و
چطور همان تغییرات را ادامه بدهی.

---

## ۱) وضعیت فعلی در یک نگاه

- بک‌اند اصلی: **Supabase** (بدون نیاز به PHP). آدرس پروژه:
  `https://wspaerzwzejcyorrszga.supabase.co`
- پوشهٔ `api/` (PHP) فقط به‌عنوان **fallback** مانده است: اگر متغیرهای محیطی
  تنظیم نشده باشند، برنامه به همان مسیرهای `/api/...` برمی‌گردد.
- خروجی دیپلوی در `dist/` ساخته می‌شود و ساختارش مثل capital است:
  `index.html` · `.htaccess` · `_redirects` · `assets` · `fonts` · `images` · `videos`

## ۲) راه‌اندازی در سه خط

```bash
cp .env.example .env      # کلید publishable داخلش هست (راز نیست)
npm install
npm run build             # خروجی در dist/
```

برای اجرای محلی: `npm run dev` (یا `npm run dev:vite`).

بررسی سلامت کد:

```bash
npm run typecheck         # باید بدون خطا باشد
```

نکته: `npm test` در این ریپو ۹ تست قراردادی دارد که از قبل fail می‌شوند؛
معیار «سالم بودن» همین `typecheck` + `build` است.

## ۳) کد Supabase کجاست

| فایل | کار |
|---|---|
| `src/lib/supabase/client.ts` | ساخت کلاینت، نام جدول‌ها و باکت‌ها |
| `src/lib/supabase/auth.ts` | ورود با رمز، لینک ایمیل، گوگل، خروج |
| `src/lib/supabase/content.ts` | خواندن محتوای عمومی سایت |
| `src/lib/supabase/public-projection.ts` | تبدیل محتوای ادمین به محتوای عمومی |
| `src/lib/supabase/admin.ts` | خواندن/ذخیرهٔ محتوا با RPC و etag |
| `src/lib/supabase/enroll.ts` | ثبت‌نام دوره |
| `src/lib/supabase/intake.ts` | فرم‌های ورودی (سایت/ورکشاپ/آکادمی) |
| `src/lib/supabase/media.ts` | آپلود ویدیو به Storage |
| `src/lib/supabase/library.ts` | کتابخانهٔ PDF با لینک امضاشده |
| `src/lib/supabase/webinar.ts` | اتاق وبینار، سیگنالینگ، لینک ورود |

همهٔ کامپوننت‌ها با `supabaseConfigured` شاخه می‌شوند؛ یعنی مسیر Supabase و
مسیر PHP کنار هم زنده‌اند.

## ۴) دیتابیس

- جدول‌ها: `rosie_content` · `rosie_profiles` · `rosie_reservations` ·
  `rosie_webinar_rooms` · `rosie_admin_state`
- باکت‌ها: `rosie-media` (عمومی) و `rosie-private` (کتابخانه، لینک ۳۰۰ ثانیه‌ای)
- توابع: `is_rosie_admin()` · `rosie_read_admin_content()` ·
  `rosie_save_admin_content(...)` · `rosie_webinar_event/save/signal/join_url`
- مایگریشن‌ها در `supabase/migrations/` — اگر پروژهٔ تازه ساختید، همین‌ها را
  به ترتیب اجرا کنید. راهنمای کامل: `SUPABASE-SETUP-IR.md` و `supabase/README-IR.md`

نقش‌ها: هر کسی که در `rosie_profiles.role = 'admin'` باشد، پنل را می‌بیند.

## ۵) دیپلوی روی cPanel

1. `npm run build`
2. محتویات `dist/` را در `public_html` بریزید (یا زیپ کنید و Extract).
3. پوشهٔ `images` را حذف نکنید؛ اسکریپت ساخت آن را می‌سازد.

`.htaccess` ساخته‌شده مسیرهای `api/` و فایل‌های SEO را فقط وقتی rewrite می‌کند
که `api/index.php` واقعاً روی هاست باشد؛ وگرنه ۴۰۴ تمیز می‌دهد.

## ۶) کارهای باقی‌مانده (اختیاری)

- ورود گوگل: باید Client ID/Secret گوگل در داشبورد Supabase ثبت شود؛ تا آن موقع
  دکمه خطای روشن `google_not_configured` می‌دهد.
- اگر لینک Google Meet برای وبینار لازم شد، بهتر است در محتوای عمومی نباشد و از
  `rosie_webinar_join_url` استفاده شود.
- بخش «کاربران» اضافه شد (`rosie_admin_list_users` / `rosie_admin_set_role`).
  حذف کامل حساب از پنل انجام نمی‌شود و باید از داشبورد Supabase باشد.
- `robots.txt` و `sitemap.xml` با `npm run sitemap` از محتوای زنده ساخته می‌شوند
  و در `dist` می‌مانند.
- PWA (نصب روی گوشی) داخل `assets/pwa` برگشت؛ `.htaccess` هدر
  `Service-Worker-Allowed: /` را می‌دهد.

## ۷) قواعد امنیتی

- کلید `service_role` / `sb_secret_*` هرگز در فرانت‌اند یا در `.env` عمومی نباشد.
- کارهای مدیریتی فقط از طریق توابع `SECURITY DEFINER` با بررسی `is_rosie_admin()`.
