<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/auth.php';
require_once dirname(__DIR__) . '/mail.php';

function safe_return_path($value, string $fallback = '/academy'): string
{
    if (!is_string($value) || $value === '') return $fallback;
    if (!str_starts_with($value, '/') || str_starts_with($value, '//')) return $fallback;
    if (str_starts_with($value, '/api/') || str_starts_with($value, '/admin')) {
        if (!str_starts_with($value, '/admin/fa') && !str_starts_with($value, '/admin/en') && !str_starts_with($value, '/admin')) {
            return $fallback;
        }
    }
    return substr($value, 0, 500);
}

function handle_auth_routes(string $method, string $subPath, array $query): ?RosieHttpResponse
{
    $cfg = rosie_config();

    // ── نشست کاربر و مدیر ──────────────────────────────
    if ($subPath === '/auth/me' && $method === 'GET') {
        return RosieHttpResponse::json(['ok' => true, 'user' => get_session()]);
    }

    if ($subPath === '/admin/session' && $method === 'GET') {
        return RosieHttpResponse::json(['ok' => true, 'user' => get_admin_session()]);
    }

    if ($subPath === '/auth/login' && $method === 'POST') {
        verify_csrf_or_stop($method);
        $body = json_decode_request_body();
        $email = strtolower(trim(clean_text((string)($body['email'] ?? ''), 254)));
        $password = (string)($body['password'] ?? '');
        if ($email === '' || $password === '') {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_payload'], 400);
        }
        $rateKey = 'login:' . client_ip() . '|' . $email;
        $rate = rate_limit_check_and_record($rateKey, 12, 15 * 60, false);
        if ($rate['limited']) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_attempts'], 429)->withHeader('Retry-After', (string)$rate['retry_after']);
        }
        $result = verify_credentials($email, $password);
        if (!$result['ok']) {
            rate_limit_check_and_record($rateKey, 12, 15 * 60, true);
            return RosieHttpResponse::json(['ok' => false, 'error' => $result['error']], 401);
        }
        $res = RosieHttpResponse::json(['ok' => true, 'user' => $result['user']], 200);
        attach_session_cookie($res, $result['user']);
        return $res;
    }

    if ($subPath === '/auth/logout' && $method === 'POST') {
        verify_csrf_or_stop($method);
        $res = RosieHttpResponse::json(['ok' => true], 200);
        clear_session_cookie($res);
        return $res;
    }

    if ($subPath === '/auth/signup' && $method === 'POST') {
        verify_csrf_or_stop($method);
        $rate = rate_limit_check_and_record('signup:' . client_ip(), 10, 3600, true);
        if ($rate['limited']) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_attempts'], 429);
        }
        $body = json_decode_request_body();
        $name = clean_text((string)($body['name'] ?? ''), 120);
        $email = strtolower(trim(clean_text((string)($body['email'] ?? ''), 254)));
        $password = (string)($body['password'] ?? '');
        if ($name === '' || $email === '' || $password === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_payload'], 400);
        }
        if (strlen($password) < 6) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'password_too_short'], 400);
        }
        if (find_user_by_email($email)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'email_taken'], 409);
        }
        try {
            $pub = insert_user_record($name, $email, 'user', hash_password($password), 'form', 'form');
        } catch (Throwable $e) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'email_taken'], 409);
        }
        $sessionUser = ['id' => $pub['id'], 'name' => $pub['name'], 'email' => $pub['email'], 'role' => $pub['role']];
        $res = RosieHttpResponse::json(['ok' => true, 'user' => $sessionUser], 201);
        attach_session_cookie($res, $sessionUser);
        return $res;
    }

    // ── ورود با کد ۶ رقمی ایمیل ─────────────────────────
    if ($subPath === '/auth/email/status' && $method === 'GET') {
        $status = mail_sender_available();
        $testMode = !empty($cfg['EMAIL_LOGIN_TEST_MODE']);
        $available = $status['enabled'] && ($status['canSend'] || $testMode);
        return RosieHttpResponse::json([
            'ok' => true,
            'enabled' => $status['enabled'],
            'available' => $available,
            'provider' => $status['smtp'] ?? false ? 'smtp' : (($status['resend'] ?? false) ? 'resend' : 'mail'),
            'testMode' => $testMode,
            'error' => $available ? null : 'email_not_configured',
        ]);
    }

    if ($subPath === '/auth/email/request' && $method === 'POST') {
        verify_csrf_or_stop($method);
        if (empty($cfg['EMAIL_LOGIN_ENABLED'])) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'email_login_disabled'], 403);
        }
        $body = json_decode_request_body();
        $email = strtolower(trim(clean_text((string)($body['email'] ?? ''), 190)));
        if (!preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/', $email)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_email'], 400);
        }
        $entry = ($body['entry'] ?? 'login') === 'signup' ? 'signup' : 'login';
        if ($entry === 'login' && ($body['allowSignup'] ?? true) === false) { /* no-op */ }

        $rateIp = rate_limit_check_and_record('email-code-ip:' . client_ip(), 15, 15 * 60, true);
        if ($rateIp['limited']) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_attempts'], 429);
        }

        $pdo = db();
        $stmt = $pdo->prepare('SELECT * FROM rozie_login_codes WHERE email = ?');
        $stmt->execute([$email]);
        $existing = $stmt->fetch();
        $nowMs = ms_now();
        if ($existing && ($nowMs - (int)$existing['last_sent_at']) < 60000) {
            $wait = max(1, (int)ceil((60000 - ($nowMs - (int)$existing['last_sent_at'])) / 1000));
            return RosieHttpResponse::json(['ok' => false, 'error' => 'cooldown', 'retryAfterS' => $wait], 429);
        }

        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $codeHash = hash_hmac('sha256', 'code|' . $email . '|' . $code, auth_secret());
        $tokenHash = hash_hmac('sha256', 'link|' . $code . '|' . $email, auth_secret());
        $returnTo = safe_return_path($body['returnTo'] ?? '/academy', '/academy');

        $pdo->beginTransaction();
        try {
            $del = $pdo->prepare('DELETE FROM rozie_login_codes WHERE email = ?');
            $del->execute([$email]);
            $ins = $pdo->prepare('INSERT INTO rozie_login_codes (email, code_hash, token_hash, expires_at, attempts, last_sent_at, return_to) VALUES (?, ?, ?, ?, 0, ?, ?)');
            $ins->execute([$email, $codeHash, $tokenHash, $nowMs + 10 * 60 * 1000, $nowMs, $returnTo]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            return RosieHttpResponse::json(['ok' => false, 'error' => 'server_error'], 500);
        }

        $subject = 'کد ورود به آتلیه رزی: ' . $code;
        $messageText = "سلام،\n\nکد ورود شما به وب‌سایت آتلیه رزی:\n\n{$code}\n\nاین کد تا ۱۰ دقیقه اعتبار دارد. اگر شما این درخواست را نداده‌اید، این ایمیل را نادیده بگیرید.\n";
        $sent = send_rosie_email($email, $subject, $messageText);

        if (!$sent && empty($cfg['EMAIL_LOGIN_TEST_MODE'])) {
            $del = $pdo->prepare('DELETE FROM rozie_login_codes WHERE email = ?');
            $del->execute([$email]);
            return RosieHttpResponse::json(['ok' => false, 'error' => 'email_not_configured'], 503);
        }

        $payload = ['ok' => true];
        if (!empty($cfg['EMAIL_LOGIN_TEST_MODE'])) $payload['devCode'] = $code;
        return RosieHttpResponse::json($payload);
    }

    if ($subPath === '/auth/email/verify' && $method === 'POST') {
        verify_csrf_or_stop($method);
        $body = json_decode_request_body();
        $email = strtolower(trim(clean_text((string)($body['email'] ?? ''), 190)));
        $code = preg_replace('/\D/', '', (string)($body['code'] ?? ''));
        if ($email === '' || strlen($code) !== 6) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_code'], 400);
        }

        $pdo = db();
        $stmt = $pdo->prepare('SELECT * FROM rozie_login_codes WHERE email = ?');
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        if (!$row) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'code_expired'], 400);
        }
        if ((int)$row['expires_at'] < ms_now()) {
            $pdo->prepare('DELETE FROM rozie_login_codes WHERE email = ?')->execute([$email]);
            return RosieHttpResponse::json(['ok' => false, 'error' => 'code_expired'], 400);
        }
        if ((int)$row['attempts'] >= 5) {
            $pdo->prepare('DELETE FROM rozie_login_codes WHERE email = ?')->execute([$email]);
            return RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_attempts'], 429);
        }

        $expected = hash_hmac('sha256', 'code|' . $email . '|' . $code, auth_secret());
        if (!hash_equals((string)$row['code_hash'], $expected)) {
            $pdo->prepare('UPDATE rozie_login_codes SET attempts = attempts + 1 WHERE email = ?')->execute([$email]);
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_code'], 400);
        }

        $returnTo = safe_return_path($row['return_to'] ?? '/academy', '/academy');
        $pdo->prepare('DELETE FROM rozie_login_codes WHERE email = ?')->execute([$email]);

        $user = find_user_by_email($email);
        if ($user) {
            $sessionUser = ['id' => $user['id'], 'name' => $user['name'], 'email' => $user['email'], 'role' => $user['role']];
        } else {
            $name = explode('@', $email)[0];
            $pub = insert_user_record($name, $email, 'user', null, 'email', 'email');
            $sessionUser = ['id' => $pub['id'], 'name' => $pub['name'], 'email' => $pub['email'], 'role' => $pub['role']];
        }
        $res = RosieHttpResponse::json(['ok' => true, 'user' => $sessionUser, 'returnTo' => $returnTo]);
        attach_session_cookie($res, $sessionUser);
        return $res;
    }

    // ── ورود با گوگل (OAuth2 + PKCE) ─────────────────────
    if ($subPath === '/auth/google/status' && $method === 'GET') {
        return RosieHttpResponse::json([
            'ok' => true,
            'configured' => !empty($cfg['GOOGLE_CLIENT_ID']) && !empty($cfg['GOOGLE_CLIENT_SECRET']),
        ]);
    }

    if ($subPath === '/auth/google/start' && $method === 'POST') {
        verify_csrf_or_stop($method);
        if (empty($cfg['GOOGLE_CLIENT_ID']) || empty($cfg['GOOGLE_CLIENT_SECRET'])) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'google_not_configured'], 503);
        }
        $body = json_decode_request_body();
        $returnTo = safe_return_path($body['returnTo'] ?? '/academy', '/academy');
        $verifier = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
        $state = bin2hex(random_bytes(16));
        $redirectUri = google_redirect_uri();

        $cookieData = ['state' => $state, 'verifier' => $verifier, 'returnTo' => $returnTo, 'exp' => time() + 600];
        $raw = b64url_encode(json_encode($cookieData));
        $sig = b64url_encode(hash_hmac('sha256', $raw, auth_secret(), true));
        $signed = $raw . '.' . $sig;

        $params = http_build_query([
            'client_id' => $cfg['GOOGLE_CLIENT_ID'],
            'redirect_uri' => $redirectUri,
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'code_challenge' => $challenge,
            'code_challenge_method' => 'S256',
            'access_type' => 'online',
        ]);

        $res = RosieHttpResponse::json(['ok' => true, 'url' => 'https://accounts.google.com/o/oauth2/v2/auth?' . $params]);
        $res->withCookie(cookie_string('ra-google-oauth', $signed, ['max_age' => 600, 'http_only' => true, 'same_site' => 'Lax']));
        return $res;
    }

    if ($subPath === '/auth/google/callback' && $method === 'GET') {
        $failRedirect = function (string $err) {
            $r = new RosieHttpResponse();
            $r->status = 302;
            $r->headers[] = ['Location', '/login?google_error=' . rawurlencode($err)];
            return $r;
        };

        $cookieVal = (string)($_COOKIE['ra-google-oauth'] ?? '');
        if (!str_contains($cookieVal, '.')) return $failRedirect('google_state');
        [$raw, $sig] = explode('.', $cookieVal, 2);
        if (!hash_equals(b64url_encode(hash_hmac('sha256', $raw, auth_secret(), true)), $sig)) return $failRedirect('google_state');
        $saved = json_decode(b64url_decode($raw), true);
        if (!is_array($saved) || ($saved['exp'] ?? 0) < time()) return $failRedirect('google_state');
        if (empty($_GET['code']) || (string)($_GET['state'] ?? '') !== (string)($saved['state'] ?? '')) {
            return $failRedirect('google_cancelled');
        }

        $redirectUri = google_redirect_uri();
        $postFields = http_build_query([
            'code' => (string)$_GET['code'],
            'client_id' => (string)$cfg['GOOGLE_CLIENT_ID'],
            'client_secret' => (string)$cfg['GOOGLE_CLIENT_SECRET'],
            'redirect_uri' => $redirectUri,
            'grant_type' => 'authorization_code',
            'code_verifier' => (string)$saved['verifier'],
        ]);
        $tokenJson = http_post_form('https://oauth2.googleapis.com/token', $postFields);
        $tokens = $tokenJson ? json_decode($tokenJson, true) : null;
        if (!is_array($tokens) || empty($tokens['id_token'])) return $failRedirect('google_failed');

        $jwtParts = explode('.', (string)$tokens['id_token']);
        if (count($jwtParts) < 2) return $failRedirect('google_failed');
        $claims = json_decode(b64url_decode($jwtParts[1]), true);
        if (!is_array($claims) || empty($claims['email']) || empty($claims['sub'])) return $failRedirect('google_failed');
        if (($claims['aud'] ?? '') !== (string)$cfg['GOOGLE_CLIENT_ID']) return $failRedirect('google_failed');
        if (isset($claims['exp']) && (int)$claims['exp'] < time()) return $failRedirect('google_failed');
        if (($claims['email_verified'] ?? true) === false) return $failRedirect('google_email_unverified');

        $email = strtolower(trim((string)$claims['email']));
        $user = find_user_by_email($email);
        if ($user) {
            $sessionUser = ['id' => $user['id'], 'name' => $user['name'], 'email' => $user['email'], 'role' => $user['role']];
        } else {
            $name = clean_text((string)($claims['name'] ?? explode('@', $email)[0]), 120) ?: explode('@', $email)[0];
            $pub = insert_user_record($name, $email, 'user', null, 'google', 'google');
            $sessionUser = ['id' => $pub['id'], 'name' => $pub['name'], 'email' => $pub['email'], 'role' => $pub['role']];
        }

        $r = new RosieHttpResponse();
        $r->status = 302;
        $r->headers[] = ['Location', safe_return_path($saved['returnTo'] ?? '/academy', '/academy')];
        $r->withCookie(cookie_string(SESSION_COOKIE_NAME, create_session_token($sessionUser), [
            'max_age' => 14 * 86400, 'http_only' => true, 'same_site' => 'Lax',
        ]));
        $r->withCookie(cookie_string('ra-google-oauth', '', ['max_age' => 0, 'http_only' => true, 'same_site' => 'Lax']));
        return $r;
    }

    return null;
}

function google_redirect_uri(): string
{
    $cfg = rosie_config();
    if (!empty($cfg['GOOGLE_REDIRECT_URI'])) return (string)$cfg['GOOGLE_REDIRECT_URI'];
    $scheme = is_https_request() ? 'https' : 'http';
    $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost';
    $host = explode(',', (string)$host)[0];
    return $scheme . '://' . trim($host) . '/api/auth/google/callback';
}

function http_post_form(string $url, string $fields): ?string
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $fields,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded'],
        ]);
        $out = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($out !== false && $code >= 200 && $code < 300) ? (string)$out : null;
    }
    $ctx = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => "Content-Type: application/x-www-form-urlencoded\r\n",
            'content' => $fields,
            'timeout' => 15,
            'ignore_errors' => true,
        ],
    ]);
    $res = @file_get_contents($url, false, $ctx);
    return $res !== false ? $res : null;
}
