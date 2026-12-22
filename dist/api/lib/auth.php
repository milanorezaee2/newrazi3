<?php
declare(strict_types=1);

require_once __DIR__ . '/core.php';

/* ── رمزنگاری و هش رمز عبور (سازگار با فرمت قبلی PBKDF2-SHA256) ── */

function hash_password(string $password): string
{
    $salt = bin2hex(random_bytes(16));
    $iterations = 100000;
    $hash = hash_pbkdf2('sha256', $password, $salt, $iterations, 64);
    return "pbkdf2:{$iterations}:{$salt}:{$hash}";
}

function verify_password(string $password, string $stored): bool
{
    $parts = explode(':', $stored);
    if (count($parts) !== 4 || $parts[0] !== 'pbkdf2') return false;
    $iter = (int)$parts[1];
    if ($iter < 1000 || $iter > 2000000) return false;
    $hash = hash_pbkdf2('sha256', $password, $parts[2], $iter, 64);
    return hash_equals(strtolower($parts[3]), strtolower($hash));
}

/* ── نشست با کوکی HttpOnly امضاشده با HMAC-SHA256 ── */

function b64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function b64url_decode(string $data): string
{
    $pad = strlen($data) % 4;
    if ($pad > 0) $data .= str_repeat('=', 4 - $pad);
    return base64_decode(strtr($data, '-_', '+/'), true) ?: '';
}

function create_session_token(array $user): string
{
    $payload = [
        'id' => (string)$user['id'],
        'name' => (string)$user['name'],
        'email' => (string)$user['email'],
        'role' => (string)$user['role'],
        'exp' => time() + 14 * 86400,
    ];
    if (!empty($user['artistId'])) $payload['artistId'] = (string)$user['artistId'];
    $body = b64url_encode(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $sig = b64url_encode(hash_hmac('sha256', $body, auth_secret(), true));
    return $body . '.' . $sig;
}

function read_session_token(?string $token): ?array
{
    if (!is_string($token) || $token === '' || strpos($token, '.') === false) return null;
    [$body, $sig] = explode('.', $token, 2);
    $expected = b64url_encode(hash_hmac('sha256', $body, auth_secret(), true));
    if (!hash_equals($expected, $sig)) return null;
    $data = json_decode(b64url_decode($body), true);
    if (!is_array($data)) return null;
    if (!isset($data['exp']) || (int)$data['exp'] < time()) return null;
    if (empty($data['id']) || empty($data['email']) || empty($data['role'])) return null;
    $user = [
        'id' => (string)$data['id'],
        'name' => (string)($data['name'] ?? ''),
        'email' => (string)$data['email'],
        'role' => (string)$data['role'],
    ];
    if (!empty($data['artistId'])) $user['artistId'] = (string)$data['artistId'];
    return $user;
}

function get_session(): ?array
{
    return read_session_token($_COOKIE[SESSION_COOKIE_NAME] ?? null);
}

function attach_session_cookie(RosieHttpResponse $res, array $user): void
{
    $res->withCookie(cookie_string(SESSION_COOKIE_NAME, create_session_token($user), [
        'max_age' => 14 * 86400,
        'http_only' => true,
        'same_site' => 'Lax',
    ]));
}

function clear_session_cookie(RosieHttpResponse $res): void
{
    $res->withCookie(cookie_string(SESSION_COOKIE_NAME, '', [
        'max_age' => 0,
        'http_only' => true,
        'same_site' => 'Lax',
    ]));
}

function get_admin_session(): ?array
{
    $s = get_session();
    return ($s && ($s['role'] ?? '') === 'admin') ? $s : null;
}

function require_admin_or_stop(): array
{
    $admin = get_admin_session();
    if (!$admin) {
        stop(RosieHttpResponse::json(['ok' => false, 'error' => 'unauthorized'], 401));
    }
    return $admin;
}

function admin_configured(): bool
{
    $cfg = rosie_config();
    return !empty($cfg['ADMIN_EMAIL']) && !empty($cfg['ADMIN_PASSWORD']);
}

function has_granted_reservation(array $reservations, string $slug, ?array $session): bool
{
    if (!$session) return false;
    if (($session['role'] ?? '') === 'admin') return true;
    $email = strtolower(trim((string)$session['email']));
    foreach ($reservations as $r) {
        if (($r['eventSlug'] ?? '') !== $slug) continue;
        if (($r['status'] ?? '') === 'cancelled') continue;
        if (($r['accessGranted'] ?? false) !== true) continue;
        $sameUser = isset($r['userId']) && $r['userId'] !== null && isset($session['id']) && $r['userId'] === $session['id'];
        $sameEmail = strtolower(trim((string)($r['email'] ?? ''))) === $email;
        if ($sameUser || $sameEmail) return true;
    }
    return false;
}

/* ── کاربران در جدول MySQL ───────────────────────────── */

function row_to_public_user(array $row): array
{
    $u = [
        'id' => (string)$row['id'],
        'name' => (string)$row['name'],
        'email' => (string)$row['email'],
        'role' => (string)$row['role'],
    ];
    if (!empty($row['artist_id'])) $u['artistId'] = (string)$row['artist_id'];
    return $u;
}

function row_to_stored_user(array $row): array
{
    $u = row_to_public_user($row);
    $u['passwordHash'] = (string)($row['password_hash'] ?? '');
    $u['createdAt'] = (string)$row['created_at'];
    if (!empty($row['method'])) $u['method'] = (string)$row['method'];
    if (!empty($row['source'])) $u['source'] = (string)$row['source'];
    return $u;
}

function find_user_by_email(string $email): ?array
{
    $stmt = db()->prepare('SELECT * FROM rozie_users WHERE email = ? LIMIT 1');
    $stmt->execute([strtolower(trim($email))]);
    $row = $stmt->fetch();
    return $row ? row_to_stored_user($row) : null;
}

function get_all_users(): array
{
    $rows = db()->query('SELECT * FROM rozie_users')->fetchAll();
    return array_map('row_to_stored_user', $rows ?: []);
}

function insert_user_record(string $name, string $email, string $role = 'user', ?string $passwordHash = null, string $method = 'form', string $source = ''): array
{
    $id = 'u-' . rand_hex(8);
    $email = strtolower(trim($email));
    $stmt = db()->prepare(
        'INSERT INTO rozie_users (id, name, email, role, password_hash, artist_id, method, source, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)'
    );
    $stmt->execute([$id, $name, $email, $role, $passwordHash, $method, $source ?: null, now_iso()]);
    $fetch = db()->prepare('SELECT * FROM rozie_users WHERE id = ?');
    $fetch->execute([$id]);
    $row = $fetch->fetch();
    $pub = row_to_public_user($row);
    $pub['createdAt'] = (string)$row['created_at'];
    if (!empty($row['method'])) $pub['method'] = (string)$row['method'];
    return $pub;
}

function verify_credentials(string $email, string $password): array
{
    $e = strtolower(trim($email));
    $cfg = rosie_config();
    if (admin_configured()) {
        $cfgEmail = strtolower(trim((string)$cfg['ADMIN_EMAIL']));
        $cfgPass = (string)$cfg['ADMIN_PASSWORD'];
        if (hash_equals($cfgEmail, $e) && hash_equals($cfgPass, $password)) {
            return [
                'ok' => true,
                'user' => ['id' => 'admin', 'name' => explode('@', $e)[0], 'email' => $e, 'role' => 'admin'],
            ];
        }
    }

    $stored = find_user_by_email($e);
    if (!$stored || empty($stored['passwordHash']) || !verify_password($password, $stored['passwordHash'])) {
        return ['ok' => false, 'error' => 'invalid_credentials'];
    }
    $user = [
        'id' => $stored['id'],
        'name' => $stored['name'],
        'email' => $stored['email'],
        'role' => $stored['role'],
    ];
    if (!empty($stored['artistId'])) $user['artistId'] = $stored['artistId'];
    return ['ok' => true, 'user' => $user];
}
