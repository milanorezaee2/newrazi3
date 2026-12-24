# از اینجا شروع کن

این فایل برای «سازندهٔ بعدی» است — انسانی یا هوش مصنوعی. سه دقیقه بخوان، بعد شروع کن.

---

## ۱) این سایت چیست

آتلیه رزی: سایت پورتفولیو + آکادمی، دو زبانه (فارسی RTL / انگلیسی LTR).
بک‌اند **Supabase** است؛ پوشهٔ `api/` (PHP) فقط پشتیبان (fallback) است و روی
هاست وجود ندارد. خروجی نهایی در `dist/` ساخته می‌شود.

## ۲) شروع در سه خط

```bash
cp .env.example .env      # کلید publishable داخلش هست (راز نیست)
npm install
npm run dev               # یا: npm run build  →  dist/
```

سالم بودن کد:

```bash
npm run typecheck         # باید بی‌خطا باشد
npm run build             # باید OK بدهد
```

> `npm test` از قبل ۹ تست شکسته دارد؛ معیار سالم بودن همان دو دستور بالا است.

## ۳) اطلاعات پروژه

| مورد | مقدار |
|---|---|
| مخزن | `milanorezaee2/newrazi3`، شاخهٔ اصلی: `main` |
| Supabase project ref | `wspaerzwzejcyorrszga` (منطقه: eu-west-1) |
| آدرس Supabase | `https://wspaerzwzejcyorrszga.supabase.co` |
| دامنهٔ سایت | `https://rosyatelier.com` |
| ایمیل ادمین | `milpardi41@gmail.com` |

## ۴) چه چیزی کجاست

| مسیر | کار |
|---|---|
| `src/lib/supabase/` | تمام ارتباط با Supabase (auth, content, admin, library, webinar, users) |
| `src/components/admin/` | پنل ادمین، شامل `UsersManager.tsx` (بخش کاربران) |
| `supabase/migrations/` | همهٔ مایگریشن‌ها — روی همین پروژه اجرا شده‌اند |
| `public/.htaccess` | تنظیمات cPanel (SPA، امنیت، PWA، ۴۰۴ تمیز برای `api/`) |
| `public/robots.txt` · `public/sitemap.xml` | با `npm run sitemap` از محتوای زنده ساخته می‌شوند |
| `public/assets/pwa/` | مانیفست، آیکون‌ها و سرویس‌ورکر (بیرون از هفت قلم اصلی، داخل `assets`) |
| `dist/` | خروجی دیپلوی: `index.html` · `.htaccess` · `_redirects` · `assets` · `fonts` · `images` · `videos` · `robots.txt` · `sitemap.xml` |
| `HANDOFF-IR.md` | جزئیات فنی بیشتر |
| `GOOGLE-SIGNIN-IR.md` | راهنمای فعال کردن ورود با گوگل |
| `EMAIL-SMTP-IR.md` | راهنمای وصل کردن ایمیل (SMTP) |

## ۵) چه چیزی کار می‌کند

ورود/خروج (رمز)، پنل ادمین و ذخیرهٔ محتوا، بخش «کاربران» و ارتقا به ادمین،
کتابخانهٔ PDF با لینک موقت، فرم‌های ثبت‌نام، وبینار (اتاق + سیگنالینگ دوربین)،
آپلود ویدیو، عکس‌ها، `robots.txt`/`sitemap.xml`، PWA.

## ۶) چه چیزی مانده

1. **ایمیل**: SMTP اختصاصی در Supabase ثبت نشده؛ لینک‌های ایمیلی ممکن است در
   اسپم بروند. راهنما: `EMAIL-SMTP-IR.md`.
2. **ورود با گوگل**: کلید Client ID/Secret گوگل لازم است. راهنما: `GOOGLE-SIGNIN-IR.md`.
3. **دیپلوی نهایی**: بستهٔ کامل باید روی cPanel در `public_html` اکسترکت شود.
4. **تست مرورگری**: این محیط مرورگر گرافیکی ندارد؛ کلیک‌به‌کلیک را باید کاربر
   روی سایت واقعی انجام دهد.

## ۷) قاعده‌ها (نقض نکن)

1. کلید `service_role` یا `sb_secret_*` هرگز در فرانت‌اند یا `.env` عمومی نباشد.
2. کارهای مدیریتی فقط با توابع `SECURITY DEFINER` و بررسی `is_rosie_admin()`.
3. ساختار `dist` باید همان چند قلم بماند (`assets` · `fonts` · `images` · `videos`
   · `.htaccess` · `_redirects` · `index.html` + `robots.txt` · `sitemap.xml`).
4. پوشه‌های `capital/`، `rosie/` و `google_drive/` مرجع هستند و **کامیت نمی‌شوند**.

## ۸) اولین پیام برای سازندهٔ بعدی

> این ریپو را از شاخهٔ `main` بگیر و اول `START-HERE-IR.md` را بخوان.
> بک‌اند Supabase است (ref: `wspaerzwzejcyorrszga`).
> `.env.example` را به `.env` کپی کن، بعد `npm install` و `npm run dev`.
> کارهای باقی‌مانده در بخش ۶ همان فایل است.
