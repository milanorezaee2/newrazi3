<?php
declare(strict_types=1);

/**
 * دروازهٔ مرکزی تمام مسیرهای /api و همچنین robots.txt و sitemap.xml.
 * خروجی ارسال هدر و استریم فایل در همین فایل متمرکز شده تا هدرهای تکراری و کش اشتباه پیش نیاید.
 */

// بررسی کامل دیتابیس و ساخت خودکار جدول‌ها در اولین درخواست.
require_once __DIR__ . '/lib/core.php';

function rosie_dispatch(string $method, string $path, array $query): RosieHttpResponse
{
    // مسیرهای خارج از /api که از طریق .htaccess به اینجا می‌آیند
    if (in_array($path, ['/robots.txt', '/sitemap.xml'], true)) {
        db();
        require_once __DIR__ . '/lib/routes/public_routes.php';
        return handle_seo_files($path) ?? RosieHttpResponse::json(['ok' => false, 'error' => 'not_found'], 404);
    }

    $sub = preg_replace('#^/api#', '', $path, 1);
    $sub = rtrim((string)$sub, '/');
    if ($sub === '') $sub = '/';

    $adminRoutes = ['require_admin_or_stop', 'withCsrfAdmin'];

    // قبل از اتصال دیتابیس، برای مسیرهای ساده هم جداول باید آماده باشند.
    db();

    require_once __DIR__ . '/lib/routes/auth_routes.php';
    require_once __DIR__ . '/lib/routes/admin_routes.php';
    require_once __DIR__ . '/lib/routes/public_routes.php';
    require_once __DIR__ . '/lib/routes/webinar_routes.php';

    $res = handle_auth_routes($method, $sub, $query);
    if ($res !== null) return $res;

    $res = handle_admin_routes($method, $sub, $query);
    if ($res !== null) return $res;

    $res = handle_webinar_routes($method, $sub, $query);
    if ($res !== null) return $res;

    $res = handle_public_routes($method, $sub, $query);
    if ($res !== null) return $res;

    return RosieHttpResponse::json(['ok' => false, 'error' => 'not_found'], 404);
}

function rosie_build_path(): string
{
    $uri = (string)($_SERVER['REQUEST_URI'] ?? '');
    if ($uri === '') {
        $uri = (string)($_SERVER['REDIRECT_URL'] ?? ($_SERVER['SCRIPT_NAME'] ?? '/'));
    }
    $path = parse_url($uri, PHP_URL_PATH) ?: '/';
    $path = rawurldecode($path);
    // اگر در تنظیمات خاصی هاست مسیر مستقیم فایل index.php برگشت داده شد، PATH_INFO را اولویت بده
    if (($path === '/api/index.php' || str_ends_with($path, '/api/index.php')) && !empty($_SERVER['PATH_INFO'])) {
        $pi = (string)$_SERVER['PATH_INFO'];
        $path = str_starts_with($pi, '/api/') ? $pi : ('/api' . $pi);
    }
    return $path === '' ? '/' : $path;
}

$path = rosie_build_path();
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$headersToSend = [];

try {
    if ($method === 'OPTIONS') {
        $r = new RosieHttpResponse();
        $r->status = 204;
        $r->withHeader('Allow', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        $headersToSend = $r->headers;
    } else {
        // هدرهای امنیتی برای همهٔ پاسخ‌های API (اجازهٔ دوربین و میکروفون برای استودیوی وبینار)
        $r = rosie_dispatch($method, $path, $_GET);
        if (!($method === 'GET' || $method === 'HEAD') || str_starts_with($path, '/api/')) {
            ensure_csrf_cookie($r);
        }
        // درخواست‌های هم‌اصلی را پشتیبانی کن (اجازه به دامنهٔ خود سایت)
        $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
        if ($origin !== '' && strtolower((string)parse_url($origin, PHP_URL_HOST)) === request_host_name()) {
            $r->withHeader('Access-Control-Allow-Origin', $origin)
              ->withHeader('Access-Control-Allow-Credentials', 'true')
              ->withHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token, If-Match, Range')
              ->withHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
              ->withHeader('Vary', 'Origin');
        }
    }
} catch (RosieStop $stop) {
    $r = $stop->response;
    ensure_csrf_cookie($r);
} catch (Throwable $e) {
    error_log('Rosie API error: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    // نمایش پیام فنی دیتابیس در محیط کاری پنهان می‌شود تا ساختار JSON همیشه یکسان بماند.
    $msg = $e->getMessage();
    $isDb = stripos($msg, 'SQLSTATE') !== false || stripos($msg, 'Connection refused') !== false;
    $r = RosieHttpResponse::json([
        'ok' => false,
        'error' => $isDb ? 'database_connection_failed' : 'server_error',
    ], $isDb ? 503 : 500);
}

http_response_code($r->status);
$r->withHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
$r->withHeader('X-Content-Type-Options', 'nosniff');

$hasContentLength = false;
foreach ($r->headers as [$k, $v]) {
    header($k . ': ' . $v, true);
    if (strtolower($k) === 'content-length') $hasContentLength = true;
}
foreach ($r->cookies as $line) {
    header('Set-Cookie: ' . $line, false);
}

if ($method === 'HEAD' || $r->status === 304 || $r->status === 204) {
    exit;
}

if ($r->filePath !== null && is_file($r->filePath)) {
    @set_time_limit(0);
    if (function_exists('apache_setenv')) {
        @apache_setenv('no-gzip', '1');
    }
    $fp = fopen($r->filePath, 'rb');
    if ($fp) {
        fseek($fp, $r->fileStart);
        $remaining = max(0, $r->fileEnd - $r->fileStart + 1);
        while ($remaining > 0 && !feof($fp)) {
            $chunkSize = min(65536, $remaining);
            $data = fread($fp, $chunkSize);
            if ($data === false || $data === '') break;
            echo $data;
            $remaining -= strlen($data);
            if (ob_get_level() > 0) @ob_flush();
            flush();
        }
        fclose($fp);
    }
} else {
    if (!$hasContentLength) header('Content-Length: ' . strlen($r->body), true);
    echo $r->body;
}
