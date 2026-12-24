<?php
declare(strict_types=1);

require_once __DIR__ . '/core.php';

function row_to_reservation(array $row): array
{
    $r = [
        'id' => (string)$row['id'],
        'eventSlug' => (string)$row['event_slug'],
        'eventType' => (string)$row['event_type'],
        'eventTitle' => json_decode((string)$row['event_title'], true) ?: ['fa' => '', 'en' => ''],
        'startsAt' => (string)$row['starts_at'],
        'name' => (string)$row['name'],
        'email' => (string)$row['email'],
        'createdAt' => (string)$row['created_at'],
        'status' => (string)$row['status'],
        'paymentRequired' => (int)$row['payment_required'] === 1,
        'accessGranted' => (int)$row['access_granted'] === 1,
    ];
    if (!empty($row['user_id'])) $r['userId'] = (string)$row['user_id'];
    if (!empty($row['source'])) $r['source'] = (string)$row['source'];
    return $r;
}

function get_all_reservations(): array
{
    $rows = db()->query('SELECT * FROM rozie_reservations')->fetchAll();
    return array_map('row_to_reservation', $rows ?: []);
}

/**
 * ساخت رزرو با حفظ قوانین دقیق قبلی:
 *   - ثبت‌نام تکراری برای همان رویداد و همان ایمیل (یا کاربر) سند تکراری نمی‌سازد و همان رزرو برمی‌گردد.
 *   - دوره‌های آموزشی (course) ظرفیت نامحدود دارند.
 *   - برای کارگاه و وبینار در صورتی که ظرفیت > 0 باشد، فقط صندلی‌های غیرلغوشده حساب می‌شوند.
 */
function create_reservation(array $input): array
{
    $pdo = db();
    $ownTx = !$pdo->inTransaction();
    $email = strtolower(trim((string)$input['email']));
    $slug = (string)$input['eventSlug'];
    $userId = !empty($input['userId']) ? (string)$input['userId'] : null;
    $capacity = isset($input['capacity']) && is_numeric($input['capacity']) ? max(0, (int)floor((float)$input['capacity'])) : 0;
    $accessGranted = !empty($input['accessGranted']) ? 1 : 0;
    $paymentRequired = !empty($input['paymentRequired']) ? 1 : 0;

    if ($ownTx) $pdo->beginTransaction();
    try {
        $rowsStmt = $pdo->prepare("SELECT * FROM rozie_reservations WHERE event_slug = ? AND status <> 'cancelled'");
        $rowsStmt->execute([$slug]);
        $existingRows = $rowsStmt->fetchAll() ?: [];

        foreach ($existingRows as $row) {
            $sameEmail = strtolower(trim((string)$row['email'])) === $email;
            $sameUser = $userId !== null && !empty($row['user_id']) && (string)$row['user_id'] === $userId;
            if ($sameEmail || $sameUser) {
                $upd = $pdo->prepare('UPDATE rozie_reservations SET access_granted = ?, payment_required = ? WHERE id = ?');
                $upd->execute([
                    max((int)$row['access_granted'], $accessGranted),
                    (int)$row['access_granted'] === 1 ? 0 : $paymentRequired,
                    $row['id'],
                ]);
                $fetch = $pdo->prepare('SELECT * FROM rozie_reservations WHERE id = ?');
                $fetch->execute([$row['id']]);
                if ($ownTx) $pdo->commit();
                return row_to_reservation($fetch->fetch());
            }
        }

        if ($capacity > 0 && count($existingRows) >= $capacity) {
            if ($ownTx) $pdo->rollBack();
            throw new RuntimeException('event_full');
        }

        $id = 'res-' . rand_hex(8);
        $title = is_array($input['eventTitle'] ?? null)
            ? ['fa' => (string)($input['eventTitle']['fa'] ?? ''), 'en' => (string)($input['eventTitle']['en'] ?? '')]
            : ['fa' => (string)($input['eventTitle'] ?? ''), 'en' => ''];
        $titleJson = json_encode($title, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $name = mb_substr(trim((string)$input['name']), 0, 80, 'UTF-8');
        $startsAt = (string)($input['startsAt'] ?? now_iso());
        $type = in_array($input['eventType'] ?? '', ['course', 'workshop', 'webinar'], true) ? $input['eventType'] : 'course';
        $source = isset($input['source']) && is_string($input['source']) ? clean_text($input['source'], 50) : null;

        $ins = $pdo->prepare(
            'INSERT INTO rozie_reservations (id, event_slug, event_type, event_title, starts_at, user_id, name, email, status, payment_required, access_granted, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $ins->execute([$id, $slug, $type, $titleJson, $startsAt, $userId, $name, $email, 'reserved', $paymentRequired, $accessGranted, $source ?: null, now_iso()]);
        $fetch = $pdo->prepare('SELECT * FROM rozie_reservations WHERE id = ?');
        $fetch->execute([$id]);
        if ($ownTx) $pdo->commit();
        return row_to_reservation($fetch->fetch());
    } catch (Throwable $e) {
        if ($ownTx && $pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}

function update_reservation_patch(string $id, array $body): ?array
{
    $pdo = db();
    $sel = $pdo->prepare('SELECT * FROM rozie_reservations WHERE id = ?');
    $sel->execute([$id]);
    $row = $sel->fetch();
    if (!$row) return null;

    if (isset($body['accessGranted']) && is_bool($body['accessGranted'])) {
        $granted = $body['accessGranted'] ? 1 : 0;
        $paymentReq = $granted === 1 ? 0 : (int)$row['payment_required'];
        $up = $pdo->prepare('UPDATE rozie_reservations SET access_granted = ?, payment_required = ? WHERE id = ?');
        $up->execute([$granted, $paymentReq, $id]);
    } elseif (isset($body['status']) && in_array($body['status'], ['reserved', 'cancelled', 'attended'], true)) {
        $up = $pdo->prepare('UPDATE rozie_reservations SET status = ? WHERE id = ?');
        $up->execute([$body['status'], $id]);
    } else {
        throw new InvalidArgumentException('invalid_reservation_update');
    }

    $sel->execute([$id]);
    return row_to_reservation($sel->fetch());
}

function public_checkout_url(string $itemPaymentUrl, string $gatewayUrl, string $slug, float $amountToman): ?string
{
    $base = safe_external_https_url(trim($itemPaymentUrl));
    if (!$base) $base = safe_external_https_url(trim($gatewayUrl));
    if (!$base || $amountToman <= 0) return null;

    $filled = str_replace(['%7Bamount%7D', '%7Bitem%7D'], [(string)(int)$amountToman, rawurlencode($slug)], $base);
    if ($filled !== $base) return safe_external_https_url($filled) ?: null;

    $sep = str_contains($filled, '?') ? '&' : '?';
    $params = [];
    parse_str((string)(parse_url($filled, PHP_URL_QUERY) ?? ''), $params);
    if (!isset($params['amount'])) $params['amount'] = (string)(int)$amountToman;
    if (!isset($params['item'])) $params['item'] = $slug;
    $path = parse_url($filled, PHP_URL_PATH) ?: '/';
    $origin = parse_url($filled, PHP_URL_SCHEME) . '://' . parse_url($filled, PHP_URL_HOST);
    $port = parse_url($filled, PHP_URL_PORT);
    if ($port) $origin .= ':' . (int)$port;
    $query = http_build_query($params);
    $url = $origin . $path . ($query !== '' ? '?' . $query : '');
    return safe_external_https_url($url) ?: null;
}
