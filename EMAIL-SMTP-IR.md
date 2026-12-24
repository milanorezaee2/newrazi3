# ایمیل سایت: ورود با لینک، تأیید ایمیل، بازیابی رمز

Supabase برای این کارها ایمیل می‌فرستد. ایمیل‌های پیش‌فرض Supabase:

- فقط به چند نفر در ساعت اجازهٔ ارسال دارند (حدود ۲ ایمیل در ساعت)،
- از دامنهٔ `supabase.io` می‌آیند و **بیشتر وقت‌ها در Spam** می‌افتند،
- و مخصوص آزمایش‌اند، نه سایت واقعی.

یعنی الان **ورود با رمز عبور** کاملاً سالم است، ولی «ورود با لینک ایمیل» و
«بازیابی رمز» قابل اتکا نیست. راه‌حل: وصل کردن SMTP خودِ هاست (یا یک سرویس
ارسال ایمیل) به Supabase.

---

## راه ۱ (پیشنهادی) — SMTP سی‌پنل خودت

اگر روی هاستت ایمیل ساختی (مثلاً `no-reply@rosyatelier.com`):

| فیلد | مقدار |
|---|---|
| Host | `mail.rosyatelier.com` (یا همان چیزی که هاستینگ داده) |
| Port | `465` |
| Username | آدرس کامل ایمیل، مثل `no-reply@rosyatelier.com` |
| Password | رمز همان ایمیل |
| Sender email | `no-reply@rosyatelier.com` |
| Sender name | `روزی آتلیه` |

این مقادیر را از cPanel → **Email Accounts** → **Connect Devices** می‌بینی.

## راه ۲ — سرویس ایمیل تراکنشی (Resend / Brevo / Mailgun)

اگر هاست ایمیل نداشت: در <https://resend.com> ثبت‌نام کن، دامنه را تأیید کن و
از بخش SMTP همان مقادیر Host/Port/User/Pass را بردار.

## گذاشتن مقادیر در Supabase

1. برو به <https://supabase.com/dashboard/project/wspaerzwzejcyorrszga/settings/auth>
2. بخش **SMTP Settings** → **Enable Custom SMTP**
3. Host / Port / Username / Password / Sender email / Sender name را پر کن
4. **Save**

## بعد از ذخیره

1. از پنل، یک ایمیل آزمایشی بفرست (تب **Users** → کاربر → **Send magic link**).
2. اگر رسید، «ورود با لینک ایمیل» و «بازیابی رمز» هم برای کاربران کار می‌کند.
3. اگر نرسید: پوشهٔ Spam و صندوق لاگ ایمیل cPanel را چک کن، و مطمئن شو دامنه
   در DNS رکورد SPF/DKIM دارد (cPanel → Email Deliverability).

> تا وقتی SMTP وصل نشده، رمز عبور روش اصلی ورود است و همین الان کار می‌کند.
