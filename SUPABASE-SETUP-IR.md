# اتصال رزی به Supabase — وضعیت فعلی (۲۴ دسامبر ۲۰۲۶)

## اطلاعات پروژه

| مورد | مقدار |
|---|---|
| Project ref | `wspaerzwzejcyorrszga` |
| آدرس API | `https://wspaerzwzejcyorrszga.supabase.co` |
| کلید عمومی | `sb_publishable_3HlOwXRWypamVzaDFCKHAg_GmusTTVa` (در `.env`) |
| کاربر مدیر | `milpardi41@gmail.com` — نقش `admin` |
| Site URL | `https://rosieatelier.com` ✅ |
| تأیید ایمیل هنگام ثبت‌نام | خاموش (autoconfirm) ✅ |

> کلید `sb_secret_...` **هرگز** در سایت یا فایل‌ها قرار نمی‌گیرد.

## بخش‌هایی که کامل روی Supabase کار می‌کنند

| # | کار | فایل |
|---|---|---|
| ۱ | خواندن محتوای سایت از `rosie_content` | `src/lib/supabase/content.ts` |
| ۲ | ورود با ایمیل و رمز | `src/lib/supabase/auth.ts` → `AppProviders` |
| ۳ | ثبت‌نام (نام، ایمیل، رمز، نقش) | همان |
| ۴ | خروج از حساب | همان |
| ۵ | ورود بدون رمز با لینک ایمیل | `EmailCodeForm.tsx` → `signInWithOtp` |
| ۶ | ثبت‌نام دوره/ورکشاپ/وبینار | `EnrollForm.tsx` → جدول `rosie_reservations` |
| ۷ | نمایش «ورودی‌ها» در پنل (سه جریان جدا) | `IntakePanel.tsx` → `src/lib/supabase/intake.ts` |
| ۸ | تغییر وضعیت رزرو (تأیید/لغو/دسترسی) | همان (`patchReservation`) |
| ۹ | شمارش صندلی‌های هر دوره در آکادمی | `AcademyManager.tsx` |
| ۱۰ | خواندن و ذخیرهٔ محتوای پنل | `rosie_read_admin_content` / `rosie_save_admin_content` |
| ۱۱ | بازگرداندن محتوا به دادهٔ اولیه | نوشتن seed با RPC همان |
| ۱۲ | آپلود تصویر و ویدیو از پنل | باکت `rosie-media` (پوشه‌های `image/`, `video/`) |
| ۱۳ | فهرست رسانه‌های آپلودشده | `listMediaLibrary` |
| ۱۴ | اتاق زندهٔ وبینار (WebRTC، چت، پرسش) | `src/lib/supabase/webinar.ts` → `rosie_webinar_signal` |
| ۱۵ | کتاب PDF: آپلود در پنل + دانلود با لینک امضاشده | `src/lib/supabase/library.ts` |
| ۱۶ | ورود با گوگل (کد آماده است) | `signInWithGoogle` — فقط کلید گوگل لازم است |

## چیزهایی که عمداً هنوز روی بک‌اند قدیمی مانده

| # | مورد | کاری که لازم دارد |
|---|---|---|
| ۱ | ورود با گوگل | Client ID و Secret از Google Cloud، سپس فعال‌کردن Google در Supabase (۵ دقیقه) |
| ۲ | کد ۶ رقمی در ایمیل | قالب ایمیل Supabase باید عوض شود؛ فعلاً ورود با «لینک ایمیل» کار می‌کند |
| ۳ | سرور TURN | فقط اگر بیننده‌ها به STUN وصل نشوند (شبکه‌های سخت‌گیر) لازم است |

> بقیهٔ سایت بدون پوشهٔ `api` هم کار می‌کند.

## قواعد امنیتی که اعمال شده

- `rosie_content`: همه فقط می‌خوانند؛ نوشتن فقط از طریق RPC و فقط برای ادمین.
- `rosie_admin_state`: هیچ دسترسی مستقیمی از مرورگر ندارد (فقط داخل RPC).
- `rosie_reservations`: هر کسی می‌تواند ثبت‌نام کند، فقط ادمین وضعیت را تغییر می‌دهد.
- `rosie_profiles`: هر کس ردیف خودش را می‌بیند، ادمین همه را.
- `rosie-media`: خواندن عمومی، نوشتن فقط ادمین.
- `rosie-private`: کتاب PDF؛ فقط ادمین یا کسی که رزرو تأییدشده دارد، آن هم با لینک ۵ دقیقه‌ای.
- `rosie_webinar_rooms`: هیچ دسترسی مستقیمی ندارد؛ فقط از داخل تابع `rosie_webinar_signal`.

## فایل‌های migration

- `supabase/migrations/20261224140000_rosie_admin_rpc_and_grants.sql`
- `supabase/migrations/20261224160000_rosie_webinar_signal.sql`

## چطور تست کنم

1. سایت را باز کن → `/signup` → با ایمیل و رمز ثبت‌نام کن.
2. یک دوره بگیر → «پنل مدیریت → ورودی‌ها» باید همان ثبت‌نام را نشان دهد.
3. در پنل یک متن را عوض کن → ذخیره → صفحه را رفرش کن → تغییر مانده باشد.
4. یک تصویر آپلود کن → باید با آدرس `rosie-media` باز شود.
