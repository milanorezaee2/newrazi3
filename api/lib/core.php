<?php
declare(strict_types=1);

/**
 * هستهٔ بک‌اند PHP روی هاست اشتراکی — اتصال دیتابیس، ساخت خودکار جدول‌ها، کمکی‌ها و امنیت پایه.
 * طراحی SQL کاملاً استاندارد است تا روی MySQL/MariaDB هاست cPanel بدون هیچ پکیج اضافه اجرا شود.
 */

final class RosieHttpResponse
{
    /** @var array<int, array{0:string,1:string}> */
    public array $headers = [];
    /** @var array<int, string> */
    public array $cookies = [];
    public int $status = 200;
    public string $body = '';
    /** مسیر فایل برای استریم شدن با حافظهٔ کم (در صورت نیاز) */
    public ?string $filePath = null;
    public int $fileStart = 0;
    public int $fileEnd = 0;

    public static function json(array|object|null $payload, int $status = 200): self
    {
        $r = new self();
        $r->status = $status;
        $r->headers[] = ['Content-Type', 'application/json; charset=utf-8'];
        $r->headers[] = ['Cache-Control', 'private, no-store'];
        $r->headers[] = ['X-Content-Type-Options', 'nosniff'];
        $flags = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION;
        $encoded = json_encode($payload, $flags);
        $r->body = $encoded === false ? '{"ok":false,"error":"json_encode_failed"}' : $encoded;
        return $r;
    }

    public function withHeader(string $name, string $value): self
    {
        foreach ($this->headers as $i => $pair) {
            if (strcasecmp($pair[0], $name) === 0) {
                $this->headers[$i] = [$name, $value];
                return $this;
            }
        }
        $this->headers[] = [$name, $value];
        return $this;
    }

    public function withCookie(string $line): self
    {
        $this->cookies[] = $line;
        return $this;
    }
}

/**
 * این استثنا کنترل جریان را به لایهٔ بیرونی برمی‌گرداند (معادل پاسخ HTTP بلافاصله).
 */
final class RosieStop extends Exception
{
    public RosieHttpResponse $response;
    public function __construct(RosieHttpResponse $response)
    {
        $this->response = $response;
        parent::__construct('stop', $response->status);
    }
}

function stop(RosieHttpResponse $response): void
{
    throw new RosieStop($response);
}

function rosie_config(): array
{
    static $config = null;
    if ($config !== null) return $config;

    $cfg = require dirname(__DIR__) . '/config.php';
    // Override فقط برای تست خودکار محلی وقتی متغیر محیطی صریح تنظیم شده باشد.
    $override = getenv('ROZIE_CONFIG_JSON');
    if ($override && is_string($override)) {
        $extra = json_decode($override, true);
        if (is_array($extra)) $cfg = array_merge($cfg, $extra);
    }
    $config = $cfg;
    return $config;
}

function reset_rosie_config_cache(): void
{
    // در تست‌ها بین سناریوها کش تنظیمات و اتصال دیتابیس ریست می‌شود.
    $GLOBALS['__rosie_db'] = null;
}

function is_mysql_driver(): bool
{
    return rosie_config()['SQLITE_PATH'] === '';
}

function storage_root(): string
{
    static $dir = null;
    if ($dir !== null) return $dir;
    $custom = getenv('ROZIE_STORAGE_DIR');
    if ($custom && is_string($custom)) {
        $dir = rtrim($custom, '/');
    } else {
        $dir = rtrim(dirname(__DIR__), '/\\') . '/storage';
    }
    if (!is_dir($dir)) {
        @mkdir($dir, 0750, true);
    }
    $ht = $dir . '/.htaccess';
    if (!file_exists($ht)) {
        @file_put_contents($ht, "Require all denied\n<IfModule !mod_authz_core.c>\nOrder allow,deny\nDeny from all\n</IfModule>\n");
    }
    $idx = $dir . '/index.html';
    if (!file_exists($idx)) {
        @file_put_contents($idx, '');
    }
    return $dir;
}

function db(): PDO
{
    global $__rosie_db;
    if ($__rosie_db instanceof PDO) return $__rosie_db;

    $cfg = rosie_config();
    $dsnEnv = getenv('ROZIE_DB_DSN');
    if ($dsnEnv && is_string($dsnEnv)) {
        $dsn = $dsnEnv;
    } elseif (!empty($cfg['SQLITE_PATH'])) {
        $dsn = 'sqlite:' . $cfg['SQLITE_PATH'];
    } else {
        $host = $cfg['DB_HOST'] ?: 'localhost';
        $port = (int)($cfg['DB_PORT'] ?: 3306);
        $dsn = "mysql:host={$host};port={$port};dbname={$cfg['DB_NAME']};charset=utf8mb4";
    }

    $pdo = new PDO($dsn, $cfg['DB_USER'] ?? '', $cfg['DB_PASS'] ?? '', [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_STRINGIFY_FETCHES => false,
    ]);
    if ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
        $pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
    }
    // مسیر سریع: اگر جدول‌ها از قبل آماده‌اند، فقط یک SELECT بسیار سبک — بدون اجرای CREATE/INDEX در هر درخواست
    $schemaReady = false;
    try {
        $chk = $pdo->prepare("SELECT state_json FROM rozie_state WHERE state_key = '__schema_v1'");
        $chk->execute();
        $schemaReady = (bool)$chk->fetch();
    } catch (Throwable $e) {
        $schemaReady = false;
    }
    if (!$schemaReady) {
        ensure_schema($pdo);
    }
    $__rosie_db = $pdo;
    return $pdo;
}

function ensure_schema(PDO $pdo): void
{
    $mysqlSuffix = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
        ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        : '';

    $tables = [
        "CREATE TABLE IF NOT EXISTS rozie_state (
            state_key VARCHAR(64) NOT NULL PRIMARY KEY,
            state_json LONGTEXT NOT NULL,
            etag VARCHAR(64) NOT NULL,
            updated_at VARCHAR(40) NOT NULL
        ){$mysqlSuffix}",

        "CREATE TABLE IF NOT EXISTS rozie_users (
            id VARCHAR(64) NOT NULL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            email VARCHAR(190) NOT NULL,
            role VARCHAR(20) NOT NULL,
            password_hash VARCHAR(255) NULL,
            artist_id VARCHAR(64) NULL,
            method VARCHAR(20) NULL,
            source VARCHAR(60) NULL,
            created_at VARCHAR(40) NOT NULL
        ){$mysqlSuffix}",

        "CREATE TABLE IF NOT EXISTS rozie_reservations (
            id VARCHAR(64) NOT NULL PRIMARY KEY,
            event_slug VARCHAR(190) NOT NULL,
            event_type VARCHAR(40) NOT NULL,
            event_title LONGTEXT NOT NULL,
            starts_at VARCHAR(40) NOT NULL,
            user_id VARCHAR(64) NULL,
            name VARCHAR(255) NOT NULL,
            email VARCHAR(190) NOT NULL,
            status VARCHAR(30) NOT NULL,
            payment_required INT NOT NULL,
            access_granted INT NOT NULL,
            source VARCHAR(60) NULL,
            created_at VARCHAR(40) NOT NULL
        ){$mysqlSuffix}",

        "CREATE TABLE IF NOT EXISTS rozie_login_codes (
            email VARCHAR(190) NOT NULL PRIMARY KEY,
            code_hash VARCHAR(128) NOT NULL,
            token_hash VARCHAR(128) NOT NULL,
            expires_at BIGINT NOT NULL,
            attempts INT NOT NULL,
            last_sent_at BIGINT NOT NULL,
            return_to VARCHAR(500) NOT NULL
        ){$mysqlSuffix}",

        "CREATE TABLE IF NOT EXISTS rozie_webinar_rooms (
            slug VARCHAR(120) NOT NULL PRIMARY KEY,
            data LONGTEXT NOT NULL,
            updated_at BIGINT NOT NULL
        ){$mysqlSuffix}",

        "CREATE TABLE IF NOT EXISTS rozie_rate_limits (
            rate_key VARCHAR(190) NOT NULL PRIMARY KEY,
            hits INT NOT NULL,
            reset_at BIGINT NOT NULL
        ){$mysqlSuffix}",
    ];

    foreach ($tables as $sql) {
        $pdo->exec($sql);
    }

    $indexes = [
        "CREATE UNIQUE INDEX idx_rozie_users_email ON rozie_users (email)",
        "CREATE INDEX idx_rozie_res_slug ON rozie_reservations (event_slug)",
        "CREATE INDEX idx_rozie_res_email ON rozie_reservations (email)",
    ];
    foreach ($indexes as $sql) {
        try { $pdo->exec($sql); } catch (Throwable $e) { /* index already exists */ }
    }

    // کلید امنیتی ثابت (برای امضای کوکی نشست) در خود دیتابیس ساخته و ذخیره می‌شود تا نیازی به تنظیم دستی نباشد.
    $secStmt = $pdo->prepare('SELECT state_json FROM rozie_state WHERE state_key = ?');
    $secStmt->execute(['__auth_secret']);
    $row = $secStmt->fetch();
    if (!$row) {
        $secret = bin2hex(random_bytes(32));
        try {
            $ins = $pdo->prepare('INSERT INTO rozie_state (state_key, state_json, etag, updated_at) VALUES (?, ?, ?, ?)');
            $ins->execute(['__auth_secret', json_encode(['secret' => $secret]), substr(sha1($secret), 0, 16), gmdate('c')]);
        } catch (Throwable $e) { /* درخواست همزمان دیگر همین ردیف را ساخت */ }
    }

    // در اولین اجرا محتوای کامل فعلی سایت (deploy/content.json) عیناً وارد دیتابیس می‌شود.
    $cStmt = $pdo->prepare('SELECT state_json FROM rozie_state WHERE state_key = ?');
    $cStmt->execute(['content']);
    if (!$cStmt->fetch()) {
        $seedFile = dirname(__DIR__) . '/seed/content.json';
        if (is_file($seedFile)) {
            $raw = json_decode((string)file_get_contents($seedFile), true);
            if (is_array($raw)) {
                $data = is_array($raw['data'] ?? null) ? $raw['data'] : $raw;
                $encoded = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                $etag = (is_string($raw['etag'] ?? null) && $raw['etag'] !== '') ? $raw['etag'] : substr(sha1($encoded), 0, 16);
                try {
                    $up = $pdo->prepare('INSERT INTO rozie_state (state_key, state_json, etag, updated_at) VALUES (?, ?, ?, ?)');
                    $up->execute(['content', $encoded, $etag, gmdate('c')]);
                } catch (Throwable $e) { /* درخواست همزمان دیگر دادهٔ اولیه را وارد کرد */ }
            }
        }
    }

    // علامت آماده بودن دیتابیس تا درخواست‌های بعدی هیچ پرس‌وجوی DDL نسازند
    try {
        $mark = $pdo->prepare('INSERT INTO rozie_state (state_key, state_json, etag, updated_at) VALUES (?, ?, ?, ?)');
        $mark->execute(['__schema_v1', json_encode(['ready' => true]), substr(sha1('schema-v1'), 0, 16), gmdate('c')]);
    } catch (Throwable $e) { /* از قبل علامت‌گذاری شده است */ }
}

function auth_secret(): string
{
    $stmt = db()->prepare('SELECT state_json FROM rozie_state WHERE state_key = ?');
    $stmt->execute(['__auth_secret']);
    $row = $stmt->fetch();
    if ($row) {
        $decoded = json_decode((string)$row['state_json'], true);
        if (is_array($decoded) && !empty($decoded['secret'])) return (string)$decoded['secret'];
    }
    return 'fallback-secret-please-create-database-tables';
}

/* ── کمکی‌های زمان، شناسه و متن ───────────────────────────── */

function now_iso(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

function public_html_root(): string
{
    $custom = getenv('ROZIE_PUBLIC_ROOT');
    if ($custom && is_string($custom)) return rtrim($custom, '/');
    return dirname(__DIR__, 2);
}

function ms_now(): int
{
    return (int)round(microtime(true) * 1000);
}

function rand_hex(int $bytes): string
{
    return bin2hex(random_bytes($bytes));
}

function json_decode_request_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function check_upload_access_and_rate(string $scope = 'upload'): array
{
    $admin = require_admin_or_stop();
    $rate = rate_limit_check_and_record($scope . ':' . client_ip(), 200, 300, true);
    if ($rate['limited']) {
        stop(RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_attempts'], 429)->withHeader('Retry-After', (string)$rate['retry_after']));
    }
    return $admin;
}

function clean_text(string $text, int $max = 500): string
{
    $text = strip_tags($text);
    $text = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $text) ?? $text;
    $text = trim($text);
    if (mb_strlen($text, 'UTF-8') > $max) {
        $text = mb_substr($text, 0, $max, 'UTF-8');
    }
    return $text;
}

function sanitize_plain(string $input): string
{
    $out = preg_replace('/<\s*(script|style|iframe|object|embed|svg|math|link|meta|base|form|input|button|textarea|select)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*(script|style|iframe|object|embed|svg|math|link|meta|base|form)\b[^>]*\/?>/i', '', $input);
    $out = preg_replace('/\son[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $out ?? $input) ?? $input;
    $out = preg_replace('/(javascript|data|vbscript)\s*:/i', 'blocked:', $out) ?? $out;
    return $out;
}

function sanitize_deep(mixed $value, int $depth = 0): mixed
{
    if ($depth > 8 || $value === null) return $value;
    if (is_string($value)) return sanitize_plain($value);
    if (is_array($value)) {
        $out = [];
        foreach ($value as $k => $v) {
            $out[$k] = sanitize_deep($v, $depth + 1);
        }
        return $out;
    }
    return $value;
}

/* ── قیمت، انتشار و وضعیت زنده (هماهنگ با منطق فعلی سایت) ── */

function is_free_price($price): bool
{
    if (!is_array($price)) return true;
    return ((float)($price['fa'] ?? 0)) <= 0 && ((float)($price['en'] ?? 0)) <= 0;
}

function parse_iso_ms($value): ?int
{
    if (!is_string($value) || $value === '') return null;
    try {
        return (int)(new DateTimeImmutable($value))->format('U') * 1000 + (int)((float)substr((new DateTimeImmutable($value))->format('u'), 0, 3));
    } catch (Throwable $e) {
        return null;
    }
}

function effective_live_status($event, ?int $nowMs = null): ?string
{
    if (!is_array($event)) return null;
    $status = $event['status'] ?? null;
    if ($status === 'cancelled' || $status === 'ended') return $status;
    $startsAt = parse_iso_ms($event['startsAt'] ?? null);
    $durationMin = isset($event['durationMin']) && is_numeric($event['durationMin']) ? max(0, (float)$event['durationMin']) : 0;
    if ($startsAt !== null) {
        $endsAt = $startsAt + (int)($durationMin * 60000);
        if ($endsAt <= ($nowMs ?? ms_now())) return 'ended';
    }
    return is_string($status) ? $status : null;
}

function is_published_education(array $item): bool
{
    $status = $item['draftStatus'] ?? null;
    $statusOk = ($status === null || $status === 'published');
    $publishAt = $item['publishAt'] ?? null;
    $released = true;
    if (is_string($publishAt) && $publishAt !== '') {
        $ts = parse_iso_ms($publishAt);
        $released = ($ts === null || $ts <= ms_now());
    }
    return $statusOk && $released;
}

function safe_external_https_url($value): ?string
{
    if (!is_string($value) || $value === '' || strlen($value) > 2048) return null;
    $parts = parse_url($value);
    if (!is_array($parts) || strtolower($parts['scheme'] ?? '') !== 'https') return null;
    if (!empty($parts['user']) || !empty($parts['pass']) || empty($parts['host'])) return null;
    $host = strtolower(trim($parts['host'], '[]'));
    if ($host === 'localhost' || str_ends_with($host, '.localhost') || str_ends_with($host, '.local') || str_ends_with($host, '.internal')) return null;

    if (preg_match('/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/', $host, $m)) {
        $a = (int)$m[1]; $b = (int)$m[2]; $c = (int)$m[3]; $d = (int)$m[4];
        foreach ([$a, $b, $c, $d] as $oct) if ($oct < 0 || $oct > 255) return null;
        if ($a === 0 || $a === 10 || $a === 127 || $a >= 224 || ($a === 169 && $b === 254)
            || ($a === 172 && $b >= 16 && $b <= 31) || ($a === 192 && $b === 168)
            || ($a === 100 && $b >= 64 && $b <= 127) || ($a === 198 && ($b === 18 || $b === 19))) {
            return null;
        }
    } elseif (str_contains($host, ':')) {
        if ($host === '::1' || str_starts_with($host, 'fc') || str_starts_with($host, 'fd') || str_starts_with($host, 'fe80:') || $host === '::') return null;
    }
    return $value;
}

/* ── کوکی و نشست پایه ───────────────────────────────────── */

function is_https_request(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') return true;
    $xfProto = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '';
    return strtolower(explode(',', (string)$xfProto)[0]) === 'https';
}

function request_host_name(): string
{
    $xfHost = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? '';
    $host = $xfHost !== '' ? explode(',', (string)$xfHost)[0] : (string)($_SERVER['HTTP_HOST'] ?? '');
    $host = trim($host);
    if ($host === '') return '';
    $host = preg_replace('/:\d+$/', '', $host) ?? $host;
    return strtolower($host);
}

function cookie_string(string $name, string $value, array $opts = []): string
{
    $parts = [$name . '=' . rawurlencode($value)];
    $path = $opts['path'] ?? '/';
    $parts[] = 'Path=' . $path;
    if (isset($opts['max_age'])) {
        $parts[] = 'Max-Age=' . (int)$opts['max_age'];
    }
    if (!empty($opts['http_only'])) $parts[] = 'HttpOnly';
    $sameSite = $opts['same_site'] ?? 'Lax';
    $parts[] = 'SameSite=' . $sameSite;
    if (!empty($opts['secure']) || is_https_request() || $sameSite === 'None') {
        if ($sameSite !== 'None' || !empty($opts['secure']) || is_https_request()) {
            $parts[] = 'Secure';
        }
    }
    return implode('; ', $parts);
}

const CSRF_COOKIE_NAME = 'ra-csrf';
const SESSION_COOKIE_NAME = 'ra-session';

function ensure_csrf_cookie(RosieHttpResponse $res): void
{
    $current = $_COOKIE[CSRF_COOKIE_NAME] ?? '';
    if (is_string($current) && strlen($current) >= 32) return;
    $token = rand_hex(32);
    $_COOKIE[CSRF_COOKIE_NAME] = $token;
    $opts = ['max_age' => 86400, 'http_only' => false];
    if (is_https_request()) $opts['secure'] = true;
    $res->withCookie(cookie_string(CSRF_COOKIE_NAME, $token, $opts));
}

function verify_csrf_or_stop(string $method): void
{
    if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) return;

    $expectedHost = request_host_name();
    if ($expectedHost !== '') {
        $secFetchSite = strtolower(trim((string)($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '')));
        if ($secFetchSite === 'same-origin') return;
        foreach (['HTTP_ORIGIN', 'HTTP_REFERER'] as $headerKey) {
            $val = (string)($_SERVER[$headerKey] ?? '');
            if ($val === '') continue;
            $host = parse_url($val, PHP_URL_HOST);
            if (is_string($host) && strtolower($host) === $expectedHost) return;
        }
    }

    $cookieToken = (string)($_COOKIE[CSRF_COOKIE_NAME] ?? '');
    $headerToken = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if ($cookieToken === '' || $headerToken === '' || !hash_equals($cookieToken, $headerToken)) {
        stop(RosieHttpResponse::json([
            'ok' => false,
            'error' => ($cookieToken === '' || $headerToken === '') ? 'csrf_missing' : 'csrf_mismatch',
        ], 403));
    }
}

/* ── محدودیت تعداد درخواست (در دیتابیس ذخیره می‌شود تا بین درخواست‌های PHP حفظ شود) ── */

function client_ip(): string
{
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $key) {
        if (!empty($_SERVER[$key])) {
            $v = explode(',', (string)$_SERVER[$key])[0];
            return substr(trim($v), 0, 60);
        }
    }
    return 'local';
}

function rate_limit_check_and_record(string $key, int $limit, int $windowSeconds, bool $recordOnCheck = true): array
{
    $pdo = db();
    $now = ms_now();
    $fullKey = substr($key, 0, 185);
    try {
        $clean = $pdo->prepare('DELETE FROM rozie_rate_limits WHERE rate_key = ? AND reset_at <= ?');
        $clean->execute([$fullKey, $now]);

        $sel = $pdo->prepare('SELECT hits, reset_at FROM rozie_rate_limits WHERE rate_key = ?');
        $sel->execute([$fullKey]);
        $row = $sel->fetch();

        if (!$row) {
            $hits = $recordOnCheck ? 1 : 0;
            $resetAt = $now + $windowSeconds * 1000;
            try {
                $ins = $pdo->prepare('INSERT INTO rozie_rate_limits (rate_key, hits, reset_at) VALUES (?, ?, ?)');
                $ins->execute([$fullKey, $hits, $resetAt]);
            } catch (Throwable $dup) {
                $up = $pdo->prepare('UPDATE rozie_rate_limits SET hits = hits + 1 WHERE rate_key = ?');
                if ($recordOnCheck) $up->execute([$fullKey]);
            }
            return ['limited' => false, 'retry_after' => 0];
        }

        $hits = (int)$row['hits'];
        if ($hits >= $limit) {
            return ['limited' => true, 'retry_after' => max(1, (int)ceil(((int)$row['reset_at'] - $now) / 1000))];
        }
        if ($recordOnCheck) {
            $up = $pdo->prepare('UPDATE rozie_rate_limits SET hits = hits + 1 WHERE rate_key = ?');
            $up->execute([$fullKey]);
        }
        return ['limited' => false, 'retry_after' => max(1, (int)ceil(((int)$row['reset_at'] - $now) / 1000))];
    } catch (Throwable $e) {
        return ['limited' => false, 'retry_after' => 0];
    }
}
