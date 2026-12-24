# فعال کردن «ورود با گوگل»

الان دکمهٔ گوگل در صفحهٔ ورود هست، ولی چون کلید گوگل در Supabase ثبت نشده،
پیام «ورود با گوگل هنوز برای این سایت فعال نشده است» را نشان می‌دهد. برای فعال
شدن، فقط دو مرحله لازم است: ساختن کلید در گوگل، و گذاشتن آن در Supabase.

زمان لازم: حدود ۱۰ دقیقه. هزینه: رایگان.

---

## مرحلهٔ ۱ — ساختن کلید در Google Cloud

1. برو به <https://console.cloud.google.com> و با همان حساب گوگل وارد شو.
2. بالا، کنار نام پروژه، روی لیست پروژه‌ها بزن → **New Project** → نامش را
   بگذار `rosy-atelier` → **Create**.
3. از منوی چپ: **APIs & Services** → **OAuth consent screen**.
   - نوع: **External** → **Create**
   - App name: `Rosy Atelier`
   - User support email: ایمیل خودت
   - Developer contact email: همان ایمیل
   - بقیه را خالی بگذار → **Save and Continue** تا آخر.
   - در صفحهٔ Test users، اگر خواستی، ایمیل خودت را اضافه کن.
4. از منوی چپ: **APIs & Services** → **Credentials** → **Create Credentials**
   → **OAuth client ID**.
   - Application type: **Web application**
   - Name: `Rosy Atelier Web`
   - **Authorized JavaScript origins** → Add URI:
     `https://rosyatelier.com`
   - **Authorized redirect URIs** → Add URI (این خط را دقیقاً کپی کن):
     `https://wspaerzwzejcyorrszga.supabase.co/auth/v1/callback`
   - **Create**.
5. یک پنجره باز می‌شود با **Client ID** و **Client Secret**. این دو را کپی کن
   (Secret را جای امن نگه دار).

## مرحلهٔ ۲ — گذاشتن کلید در Supabase

1. برو به <https://supabase.com/dashboard/project/wspaerzwzejcyorrszga/auth/providers>.
2. در لیست، **Google** را باز کن.
3. **Enable Sign In with Google** را روشن کن.
4. **Client ID** و **Client Secret** را در جای خودش بچسبان.
5. **Save**.

## مرحلهٔ ۳ — آزمایش

1. سایت را باز کن → «ورود» → دکمهٔ «ورود با گوگل».
2. باید به صفحهٔ انتخاب حساب گوگل برود و بعد برگردد به `rosyatelier.com`.
3. اگر خطای `redirect_uri_mismatch` دیدی، یعنی آدرس مرحلهٔ ۱ بند ۴ غلط تایپ شده؛
   همان را با خط بالا مقایسه کن.

> نکته: تا وقتی گوگل پروژه را «Published» نکرده باشد (OAuth consent screen →
> Publishing status)، فقط حساب‌هایی که در Test users اضافه شده‌اند می‌توانند
> وارد شوند. برای عموم، دکمهٔ **Publish App** را بزن.
