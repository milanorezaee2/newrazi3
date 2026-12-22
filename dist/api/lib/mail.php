<?php
declare(strict_types=1);

require_once __DIR__ . '/core.php';

/**
 * ارسال ایمیل بدون نیاز به Composer یا پکیج خارجی:
 *  ۱) اگر SMTP تنظیم شده باشد، اتصال مستقیم سوکت SMTP با TLS/SSL و AUTH LOGIN.
 *  ۲) در غیر این صورت اگر RESEND_API_KEY باشد از Resend.
 *  ۳) در آخر ارسال با mail() پیش‌فرض هاست cPanel.
 */

function mail_sender_available(): array
{
    $cfg = rosie_config();
    if (empty($cfg['EMAIL_LOGIN_ENABLED'])) {
        return ['enabled' => false, 'canSend' => false];
    }
    $hasSmtp = !empty($cfg['SMTP_HOST']) && !empty($cfg['SMTP_USER']) && !empty($cfg['SMTP_PASS']);
    $hasResend = !empty($cfg['RESEND_API_KEY']);
    $mailFn = function_exists('mail');
    return [
        'enabled' => true,
        'smtp' => $hasSmtp,
        'resend' => $hasResend,
        'canSend' => $hasSmtp || $hasResend || $mailFn,
    ];
}

function send_rosie_email(string $to, string $subject, string $textBody): bool
{
    $cfg = rosie_config();
    if (!empty($cfg['SMTP_HOST']) && !empty($cfg['SMTP_USER']) && !empty($cfg['SMTP_PASS'])) {
        return smtp_send_socket(
            (string)$cfg['SMTP_HOST'],
            (int)($cfg['SMTP_PORT'] ?: 587),
            (string)$cfg['SMTP_USER'],
            (string)$cfg['SMTP_PASS'],
            $cfg['SMTP_FROM'] ?: $cfg['SMTP_USER'],
            (string)($cfg['SMTP_FROM_NAME'] ?: 'Rosie Atelier'),
            $to,
            $subject,
            $textBody
        );
    }

    if (!empty($cfg['RESEND_API_KEY'])) {
        return send_via_resend((string)$cfg['RESEND_API_KEY'], $cfg['SMTP_FROM'] ?: 'Rosie Atelier <no-reply@rosieatelier.com>', $to, $subject, $textBody);
    }

    if (function_exists('mail')) {
        $from = $cfg['SMTP_FROM'] ?: (ini_get('sendmail_from') ?: 'no-reply@' . ($_SERVER['SERVER_NAME'] ?? 'localhost'));
        $encSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
        $headers = "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\nFrom: {$from}\r\n";
        return @mail($to, $encSubject, chunk_split(base64_encode($textBody), 76, "\r\n"), $headers);
    }

    return false;
}

function send_via_resend(string $apiKey, string $from, string $to, string $subject, string $textBody): bool
{
    if (!function_exists('curl_init')) return false;
    $payload = json_encode([
        'from' => $from,
        'to' => [$to],
        'subject' => $subject,
        'text' => $textBody,
    ], JSON_UNESCAPED_UNICODE);
    $ch = curl_init('https://api.resend.com/emails');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $apiKey, 'Content-Type: application/json'],
    ]);
    $res = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $res !== false && $code >= 200 && $code < 300;
}

function smtp_read_response($sock): array
{
    $lines = [];
    $code = 0;
    while (!feof($sock)) {
        $line = fgets($sock, 1024);
        if ($line === false) break;
        $lines[] = rtrim($line, "\r\n");
        $code = (int)substr($line, 0, 3);
        if (isset($line[3]) && $line[3] === ' ') break;
    }
    return [$code, implode("\n", $lines)];
}

function smtp_send_socket(string $host, int $port, string $user, string $pass, string $fromEmail, string $fromName, string $to, string $subject, string $body): bool
{
    $secureSsl = $port === 465;
    $remote = ($secureSsl ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $ctx = stream_context_create([
        'ssl' => ['verify_peer' => true, 'verify_peer_name' => true],
    ]);
    $sock = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$sock) return false;
    stream_set_timeout($sock, 15);

    [$code] = smtp_read_response($sock);
    if ($code !== 220) { fclose($sock); return false; }

    fwrite($sock, "EHLO rosie.local\r\n");
    [$code] = smtp_read_response($sock);
    if ($code !== 250) { fclose($sock); return false; }

    if (!$secureSsl) {
        fwrite($sock, "STARTTLS\r\n");
        [$code] = smtp_read_response($sock);
        if ($code === 220) {
            if (!@stream_socket_enable_crypto($sock, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                fclose($sock);
                return false;
            }
            fwrite($sock, "EHLO rosie.local\r\n");
            [$code] = smtp_read_response($sock);
            if ($code !== 250) { fclose($sock); return false; }
        }
    }

    fwrite($sock, "AUTH LOGIN\r\n");
    [$code] = smtp_read_response($sock);
    if ($code !== 334) { fclose($sock); return false; }
    fwrite($sock, base64_encode($user) . "\r\n");
    [$code] = smtp_read_response($sock);
    if ($code !== 334) { fclose($sock); return false; }
    fwrite($sock, base64_encode($pass) . "\r\n");
    [$code] = smtp_read_response($sock);
    if ($code !== 235) { fclose($sock); return false; }

    fwrite($sock, "MAIL FROM:<{$fromEmail}>\r\n");
    [$code] = smtp_read_response($sock);
    if ($code !== 250) { fclose($sock); return false; }
    fwrite($sock, "RCPT TO:<{$to}>\r\n");
    [$code] = smtp_read_response($sock);
    if ($code !== 250 && $code !== 251) { fclose($sock); return false; }
    fwrite($sock, "DATA\r\n");
    [$code] = smtp_read_response($sock);
    if ($code !== 354) { fclose($sock); return false; }

    $encSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $fromHeader = '=?UTF-8?B?' . base64_encode($fromName) . '?= <' . $fromEmail . '>';
    $cleanBody = preg_replace('/\r\n\.\r\n/', "\r\n.. \r\n", str_replace(["\r\n", "\n"], "\r\n", $body));
    $cleanBody = preg_replace('/^\./m', '..', $cleanBody);
    $message = "Date: " . gmdate('r') . "\r\n"
        . "From: {$fromHeader}\r\n"
        . "To: <{$to}>\r\n"
        . "Subject: {$encSubject}\r\n"
        . "MIME-Version: 1.0\r\n"
        . "Content-Type: text/plain; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($body), 76, "\r\n")
        . "\r\n.\r\n";
    fwrite($sock, $message);
    [$code] = smtp_read_response($sock);
    fwrite($sock, "QUIT\r\n");
    fclose($sock);
    return $code === 250;
}
