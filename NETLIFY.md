# دیپلوی روی Netlify — راهنمای کامل

این پروژه یک اپ **Next.js 15** با مسیرهای سروری است (ورود، پنل مدیریت، آپلود رسانه، پخش وبینار). پس روی Netlify با **Next.js Runtime** منتشر می‌شود، نه به‌صورت خروجی استاتیک. فایل `netlify.toml` و `scripts/netlify-build.mjs` همین را تنظیم می‌کنند و نیاز به هیچ تغییر دستی ندارند.

---

## ۱) اتصال مخزن (یک‌بار)

1. وارد <https://app.netlify.com> شوید → **Add new site → Import an existing project**.
2. **GitHub** را انتخاب کنید و مخزن `milanorezaee2/newrazi2` را بدهید.
3. تنظیمات ساخت به‌طور خودکار از `netlify.toml` خوانده می‌شود:
   - **Build command:** `node scripts/netlify-build.mjs`
   - **Publish directory:** `.next`
   - **Node:** ۲۰
4. **Deploy** را بزنید.

از این لحظه هر `git push` روی شاخهٔ `main` → بیلد و انتشار آنلاین و خودکار. هر Pull Request هم یک **Deploy Preview** مستقل می‌گیرد (آدرس موقت برای دیدن تغییرات قبل از مرج).

## ۲) متغیرهای محیطی (اجباری)

**Site configuration → Environment variables → Add a variable**

| متغیر | مقدار | چرا |
|---|---|---|
| `AUTH_SECRET` | یک رشتهٔ تصادفی ≥ ۳۲ کاراکتر (`openssl rand -hex 32`) | بدون آن، برنامه در production بالا نمی‌آید (امنیت نشست). |
| `ADMIN_EMAIL` | ایمیل مدیر | حساب مدیر پنل. |
| `ADMIN_PASSWORD` | یک رمز قوی | رمز همان حساب. |
| `UPSTASH_REDIS_REST_URL` | از کنسول Upstash | **ذخیرهٔ پایدار محتوا** — پایین‌تر توضیح داده شده. |
| `UPSTASH_REDIS_REST_TOKEN` | از کنسول Upstash | همان. |
| `MARKETPLACE_S3_*` (اختیاری) | بکت سازگار با S3 | برای آپلود عکس/ویدیو از پنل. |

بعد از افزودن متغیرها یک‌بار **Deploys → Trigger deploy → Clear cache and deploy site** بزنید.

## ۳) نکتهٔ مهم: ذخیرهٔ تغییرات پنل

Netlify توابع serverless را روی فایل‌سیستم **موقت** اجرا می‌کند: هر درخواست یک کپی تازه از خروجی بیلد می‌بیند و نوشتن روی دیسک پایدار نمی‌ماند.

برای همین دو لایه داریم:

- **همیشه کار می‌کند:** محتوای واقعی استودیو در زمان بیلد داخل دیپلوی «پخته» می‌شود (`deploy/content.json` → `data/content.json`). پس سایت با همان پروژه‌ها، دوره‌ها و کانال‌های ارتباطی واقعی بالا می‌آید، نه یک نسخهٔ خالی.
- **برای ویرایش از پنل:** باید **Upstash Redis** وصل شود (رایگان و چند دقیقه‌ای):
  1. در <https://console.upstash.com> یک دیتابیس Redis بسازید (منطقهٔ نزدیک).
  2. از تب **REST API** مقدار `UPSTASH_REDIS_REST_URL` و `UPSTASH_REDIS_REST_TOKEN` را بردارید.
  3. در Netlify همان دو متغیر را اضافه کنید و دوباره دیپلوی کنید.

اگر Redis وصل نباشد:
- سایت کاملاً کار می‌کند و محتوای پخته‌شده را نشان می‌دهد؛
- پنل مدیریت باز می‌شود ولی ذخیره با پیام روشن رد می‌شود (نه بی‌صدا)؛
- `GET /api/health` می‌گوید: `"backend": "static"` و `"writable": false`.

## ۴) «هر تغییری در سایت، آنلاین شود»

دو نوع تغییر داریم و هر دو خودکارند:

| تغییر | چه می‌شود |
|---|---|
| تغییر کد/طراحی (کامیت روی `main`) | Netlify خودش بیلد و منتشر می‌کند؛ حداکثر چند دقیقه. |
| تغییر محتوا از پنل (متن، پروژه، دوره، کانال‌های ارتباطی) | با Redis وصل، **بلافاصله** روی سایت دیده می‌شود؛ صفحات همه dynamic هستند و نیازی به بیلد دوباره نیست. |

اگر محتوای پنل (با Redis) را می‌خواهید در گیت هم «قفل» کنید تا بیلدهای بعدی همان را داشته باشند:

```bash
npm run deploy:snapshot   # deploy/content.json را از data/content.json می‌سازد
git add deploy/content.json && git commit -m "content snapshot" && git push
```

## ۵) دامنه

**Domain management → Add a domain**؛ رکوردهای DNS را که Netlify می‌دهد در پنل دامنه ثبت کنید. HTTPS خودکار (Let's Encrypt) است.

## ۶) بعد از دیپلوی، این‌ها را چک کنید

- `/` و `/portfolio` و `/academy` → ۲۰۰
- `/api/health` → `ok: true` و `storage.backend`
- `/admin/fa` → ورود با `ADMIN_EMAIL` / `ADMIN_PASSWORD`
- ذخیره در پنل → اگر ۵۰۳ با `store_read_only` دیدید، یعنی Redis وصل نیست (بخش ۳).

## ۷) محدودیت‌های serverless

- **آپلود فایل:** بدون بکت S3 پایدار نیست → `MARKETPLACE_S3_*` را تنظیم کنید.
- **پخش زندهٔ وبینار (WebRTC):** با تعداد کم بیننده کار می‌کند؛ برای تعداد زیاد به TURN server نیاز است (بخش زیرساخت در `DEPLOY-ISSUES.md`).
- **زمان اجرا:** حداکثر ۱۰ ثانیه (پیش‌فرض) برای هر تابع؛ آپلود ویدیوهای بزرگ باید مستقیم به S3 برود.

## ۸) اجرای همان بیلد به‌صورت محلی (برای آزمایش)

```bash
NETLIFY=true node scripts/netlify-build.mjs     # بیلد به سبک Netlify
cd .next/standalone && PORT=3055 node server.js # اجرای همان خروجی
```
