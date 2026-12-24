<?php
/**
 * تنظیمات پنل و سایت آتلیه رزی — مخصوص هاست اشتراکی cPanel (PHP + MySQL).
 *
 * فقط همین فایل را لازم است ویرایش کنید:
 *   ۱) نام دیتابیس، نام کاربری و رمز آن را از cPanel بردارید و در ۴ خط اول جای‌گزین کنید.
 *   ۲) ایمیل و رمز ورود مدیر را در ADMIN_EMAIL و ADMIN_PASSWORD بگذارید.
 * هیچ دستور Composer یا PHP اضافی لازم نیست.
 */
return [
    // ── دیتابیس MySQL هاست cPanel ───────────────────────────────
    // نمونه در سی‌پنل: hossein_rosie / hossein_siteuser / پسورد کاربر دیتابیس
    'DB_HOST' => 'localhost',
    'DB_PORT' => 3306,
    'DB_NAME' => 'rosie_db',              // نام دیتابیس در cPanel → MySQL Databases
    'DB_USER' => 'rosie_user',            // نام کاربر دیتابیس (نه نام کاربری هاست!)
    'DB_PASS' => '',                      // رمز کاربر دیتابیس

    // فقط برای اجرای محلی/تست روی کامپیوتر شخصی (روی هاست cPanel خالی بماند تا MySQL وصل شود):
    'SQLITE_PATH' => '',

    // ── حساب مدیر پنل مدیریت ──────────────────────────────────
    'ADMIN_EMAIL' => 'admin@rosieatelier.com',
    'ADMIN_PASSWORD' => 'RosieAtelier@1404', // این رمز را به رمز دلخواه خودتان تغییر دهید (حداقل ۸ کاراکتر)

    // ── ایمیل (برای ورود با کد ۶ رقمی ایمیل) ──────────────────────
    // اگر اطلاعات SMTP ایمیل همان دامنهٔ خودتان (از بخش Email Accounts در cPanel) را بدهید،
    // کدها مستقیم از ایمیل دامنه شما فرستاده می‌شوند.
    'SMTP_HOST' => '',                    // مثلاً: mail.rosieatelier.com
    'SMTP_PORT' => 587,                   // 587 برای TLS یا 465 برای SSL
    'SMTP_USER' => '',                    // مثلاً: info@rosieatelier.com
    'SMTP_PASS' => '',
    'SMTP_FROM' => '',                    // خالی بماند از SMTP_USER استفاده می‌شود
    'SMTP_FROM_NAME' => 'آتلیه رزی',
    'RESEND_API_KEY' => '',               // اختیاری: اگر کلید Resend دارید اینجا بگذارید (اولویت با SMTP است)
    'EMAIL_LOGIN_ENABLED' => true,
    'EMAIL_LOGIN_TEST_MODE' => false,     // فقط تست: کد را به جای ایمیل در صفحه نشان می‌دهد

    // ── ورود با گوگل (اختیاری — خالی بماند دکمهٔ گوگل خودکار پنهان می‌شود) ──
    // Redirect URI در کنسول گوگل: https://YOUR-DOMAIN.ir/api/auth/google/callback
    'GOOGLE_CLIENT_ID' => '',
    'GOOGLE_CLIENT_SECRET' => '',

    // ── وبینار و کلاس زنده (اختیاری) ────────────────────────────
    // اگر سرور TURN مثل coturn یا Cloudflare TURN دارید اینجا بنویسید تا اتصال دوربین در شبکه‌های سخت هم برقرار شود.
    // مثلاً: 'turn:turn.example.com:3478,turns:turn.example.com:5349'
    'TURN_URLS' => '',
    'TURN_SHARED_SECRET' => '',
];
