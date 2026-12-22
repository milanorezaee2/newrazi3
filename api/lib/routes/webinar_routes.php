<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/content.php';
require_once dirname(__DIR__) . '/reservations.php';
require_once dirname(__DIR__) . '/auth.php';

/**
 * اتاق‌های وبینار زنده در MySQL با قفل ردیف (SELECT ... FOR UPDATE) نگهداری می‌شوند تا
 * هم‌زمانی ده‌ها بیننده و مدرس همزمان، پیام چت و پرسش بدون هم‌پوشانی و از دست رفتن داده ثبت شود.
 */

const SIGNAL_ADMIN_TYPES = ['offer', 'ice-broadcaster', 'end', 'start'];
const SIGNAL_VIEWER_TYPES = ['register', 'join', 'answer', 'ice-viewer', 'chat', 'qa'];
const ROOM_TTL_MS = 43200000;       // 12 ساعت
const ATTENDEE_TTL_MS = 120000;     // 2 دقیقه عدم پاسخ (حفظ محضر حضور با ضربان قلب)

function signal_get_event(string $slug, bool $allowUnpublished = false): ?array
{
    $content = get_content();
    foreach (($content['education'] ?? []) as $item) {
        if (!is_array($item) || ($item['slug'] ?? null) !== $slug) continue;
        $type = $item['type'] ?? '';
        if ($type !== 'workshop' && $type !== 'webinar') return null;
        if (empty($item['liveEvent']) || !is_array($item['liveEvent'])) return null;
        if (!$allowUnpublished && !is_published_education($item)) return null;
        return ['item' => $item, 'config' => $item['liveEvent']];
    }
    return null;
}

function signal_turn_servers(): array
{
    $ice = [
        ['urls' => 'stun:stun.l.google.com:19302'],
        ['urls' => 'stun:stun1.l.google.com:19302'],
    ];
    $cfg = rosie_config();
    if (!empty($cfg['TURN_URLS'])) {
        $urls = array_values(array_filter(array_map('trim', explode(',', (string)$cfg['TURN_URLS']))));
        if (!empty($urls)) {
            $user = 'rosie-' . (int)floor(time() / 3600);
            $secret = (string)($cfg['TURN_SHARED_SECRET'] ?? '');
            if ($secret !== '') {
                $cred = base64_encode(hash_hmac('sha1', $user, $secret, true));
            } else {
                $user = (string)$cfg['TURN_USERNAME'] ?? '';
                $cred = (string)($cfg['TURN_CREDENTIAL'] ?? '');
            }
            $ice[] = ['urls' => $urls, 'username' => $user, 'credential' => $cred];
        }
    }
    return $ice;
}

function empty_room(array $config = []): array
{
    return [
        'offers' => [],
        'broadcasterIce' => [],
        'viewers' => [],
        'broadcasterCursor' => [],
        'chat' => [],
        'qa' => [],
        'attendees' => [],
        'status' => ($config['status'] ?? 'scheduled') === 'live' ? 'live' : 'scheduled',
        'createdAt' => ms_now(),
    ];
}

function normalize_room_shapes(array $room): array
{
    foreach (['offers', 'broadcasterIce', 'viewers', 'broadcasterCursor', 'attendees'] as $k) {
        if (!isset($room[$k]) || !is_array($room[$k])) $room[$k] = new stdClass();
        elseif ($room[$k] === []) $room[$k] = new stdClass();
    }
    foreach (['chat', 'qa'] as $k) {
        if (!isset($room[$k]) || !is_array($room[$k])) $room[$k] = [];
    }
    return $room;
}

function json_ready_room(array $room): array
{
    // در JSON خروجی فیلدهای نقشه (offers، viewers و …) باید همیشه آبجکت {} باشند نه آرایه []. (آن‌ها فقط داخل خود موتور استفاده می‌شوند)
    return $room;
}

function prune_room_attendees(array &$room, int $nowMs): void
{
    foreach ($room['attendees'] as $vid => $att) {
        $last = (int)($att['lastSeen'] ?? 0);
        if ($last < $nowMs - ATTENDEE_TTL_MS) {
            unset($room['attendees'][$vid], $room['viewers'][$vid], $room['offers'][$vid], $room['broadcasterIce'][$vid], $room['broadcasterCursor'][$vid]);
        }
    }
}

/**
 * اجرای یک عملیات اتاق داخل تراکنش با قفل ردیف.
 * $fn دریافت می‌کند ($roomByRef) و یک آرایه ['result'=>RosieHttpResponse, 'room'=>?array] برمی‌گرداند
 * (room === null یعنی اتاق در دیتابیس ذخیره نشود).
 */
function with_room(string $slug, array $config, callable $fn): mixed
{
    $pdo = db();
    $cutoff = ms_now() - ROOM_TTL_MS;
    try { $pdo->prepare('DELETE FROM rozie_webinar_rooms WHERE updated_at < ?')->execute([$cutoff]); } catch (Throwable $e) {}

    $pdo->beginTransaction();
    try {
        $lockSql = is_mysql_driver() ? 'SELECT data FROM rozie_webinar_rooms WHERE slug = ? FOR UPDATE' : 'SELECT data FROM rozie_webinar_rooms WHERE slug = ?';
        $sel = $pdo->prepare($lockSql);
        $sel->execute([$slug]);
        $row = $sel->fetch();
        $room = $row ? json_decode((string)$row['data'], true) : null;
        if (!is_array($room)) $room = empty_room($config);
        $room = normalize_room_shapes($room);

        $out = $fn($room);
        $nextRoom = $out['room'] ?? null;
        if (is_array($nextRoom)) {
            // تبدیل آرایه‌های کلیددار به stdClass برای اینکه json_encode آن‌ها را آبجکت JSON کند نه لیست
            foreach (['offers', 'broadcasterIce', 'viewers', 'broadcasterCursor', 'attendees'] as $k) {
                $nextRoom[$k] = is_array($nextRoom[$k] ?? null) ? (object)$nextRoom[$k] : new stdClass();
            }
            // برای نوشتن در پایگاه داده آبجکت استاندارد (stdClass) به آرایه تبدیل می‌شود، با JSON_FORCE_OBJECT نیستیم چون chat لیست است
            $rawJson = json_encode($nextRoom, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $exists = $row !== false && $row !== null;
            if ($exists) {
                $up = $pdo->prepare('UPDATE rozie_webinar_rooms SET data = ?, updated_at = ? WHERE slug = ?');
                $up->execute([$rawJson, ms_now(), $slug]);
            } else {
                $ins = $pdo->prepare('INSERT INTO rozie_webinar_rooms (slug, data, updated_at) VALUES (?, ?, ?)');
                $ins->execute([$slug, $rawJson, ms_now()]);
            }
        }
        $pdo->commit();
        return $out['result'];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}

function valid_ice($candidate): bool
{
    if (!is_array($candidate)) return false;
    if (!isset($candidate['candidate']) || !is_string($candidate['candidate']) || strlen($candidate['candidate']) > 2048) return false;
    foreach (['sdpMid'] as $k) {
        if (array_key_exists($k, $candidate) && $candidate[$k] !== null && !is_string($candidate[$k])) return false;
    }
    if (array_key_exists('sdpMLineIndex', $candidate) && $candidate['sdpMLineIndex'] !== null) {
        $v = $candidate['sdpMLineIndex'];
        if (!(is_int($v) || (is_string($v) && ctype_digit($v)))) return false;
    }
    return true;
}

function valid_sdp_desc($desc, string $expectedType): bool
{
    if (!is_array($desc)) return false;
    if (($desc['type'] ?? null) !== $expectedType) return false;
    $sdp = $desc['sdp'] ?? null;
    return is_string($sdp) && strlen($sdp) <= 200000;
}

function get_attendee_and_touch(array &$room, string $viewerId, int $nowMs): ?array
{
    $attendees = (array)$room['attendees'];
    if (!isset($attendees[$viewerId]) || !is_array($attendees[$viewerId])) return null;
    $att = $attendees[$viewerId];
    $att['lastSeen'] = $nowMs;
    $room['attendees'] = (object)$attendees;
    $room['attendees']->{$viewerId} = $att;
    $room['attendees'] = (array)$room['attendees'];
    return $att;
}

function room_public_status(array $room, array $config): string
{
    $eff = effective_live_status($config);
    if (($room['status'] ?? '') === 'ended' || $eff === 'ended' || $eff === 'cancelled') return 'ended';
    if (($room['status'] ?? '') === 'live' || $eff === 'live') return 'live';
    return 'scheduled';
}

function persist_live_status_in_content(string $slug, string $status): bool
{
    try {
        [$content, $etag] = get_content_with_etag();
        $changed = false;
        foreach ($content['education'] as $i => $item) {
            if (is_array($item) && ($item['slug'] ?? '') === $slug && is_array($item['liveEvent'] ?? null)) {
                $content['education'][$i]['liveEvent']['status'] = $status;
                $changed = true;
                break;
            }
        }
        if (!$changed) return false;
        save_content_cas($content, $etag);
        return true;
    } catch (Throwable $e) {
        return false;
    }
}

function handle_signal_get(string $slug, array $query): RosieHttpResponse
{
    $role = (string)($query['role'] ?? '');
    $viewerId = (string)($query['viewerId'] ?? '');
    $client = (string)($query['client'] ?? '');

    if ($role === 'ice') {
        if ($client === 'broadcaster') {
            $admin = get_admin_session();
            if (!$admin) return RosieHttpResponse::json(['ok' => false, 'error' => 'unauthorized'], 401);
        } else {
            $found = signal_get_event($slug, false);
            if (!$found) return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_found'], 404);
            $config = $found['config'];
            return with_room($slug, $config, function (array $room) use ($viewerId) {
                $att = get_attendee_and_touch($room, $viewerId, ms_now());
                if (!$att) return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'attendee_required'], 401), 'room' => null];
                return ['result' => RosieHttpResponse::json(['ok' => true, 'iceServers' => signal_turn_servers(), 'turnConfigured' => false]), 'room' => $room];
            });
        }
        return RosieHttpResponse::json(['ok' => true, 'iceServers' => signal_turn_servers(), 'turnConfigured' => false]);
    }

    if ($role === 'event') {
        $found = signal_get_event($slug, false);
        if (!$found) return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_found'], 404);
        $status = 'scheduled';
        $config = $found['config'];
        return with_room($slug, $config, function (array $room) use ($config, &$status) {
            $status = room_public_status($room, $config);
            return ['result' => RosieHttpResponse::json(['ok' => true, 'status' => $status]), 'room' => null];
        });
    }

    if ($role === 'viewer') {
        $found = signal_get_event($slug, false);
        if (!$found) return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_found'], 404);
        $config = $found['config'];
        $res = with_room($slug, $config, function (array &$room) use ($viewerId, $config, $slug) {
            $att = get_attendee_and_touch($room, $viewerId, ms_now());
            if (!$att) return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'attendee_required'], 401), 'room' => null];
            $status = room_public_status($room, $config);
            $cfg = is_array($config['webinarStream'] ?? null) ? $config['webinarStream'] : [];
            if ($status === 'ended') {
                return ['result' => RosieHttpResponse::json([
                    'status' => 'ended', 'offer' => null, 'broadcasterIce' => [], 'chat' => [], 'qa' => [],
                ]), 'room' => $room];
            }
            $offer = is_array($room['offers']) && isset($room['offers'][$viewerId]) ? $room['offers'][$viewerId] : null;
            $bIce = (is_array($room['broadcasterIce']) && isset($room['broadcasterIce'][$viewerId]) && is_array($room['broadcasterIce'][$viewerId])) ? array_values($room['broadcasterIce'][$viewerId]) : [];

            $count = 0;
            foreach (get_all_reservations() as $r) {
                if (($r['eventSlug'] ?? '') === $slug && ($r['status'] ?? '') !== 'cancelled') $count++;
            }
            $chat = ($cfg['chatEnabled'] ?? true) === false ? [] : array_slice(array_values($room['chat']), -50);
            $qa = ($cfg['qaEnabled'] ?? true) === false ? [] : array_slice(array_values($room['qa']), -100);

            return ['result' => RosieHttpResponse::json([
                'status' => $status,
                'offer' => $offer,
                'broadcasterIce' => $bIce,
                'reservationCount' => $count,
                'chat' => $chat,
                'qa' => $qa,
            ]), 'room' => $room];
        });
        return $res;
    }

    if ($role === 'broadcaster') {
        $admin = get_admin_session();
        if (!$admin) return RosieHttpResponse::json(['ok' => false, 'error' => 'unauthorized'], 401);
        $found = signal_get_event($slug, true);
        if (!$found) return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_found'], 404);
        $config = $found['config'];

        return with_room($slug, $config, function (array &$room) use ($config) {
            $cfg = is_array($config['webinarStream'] ?? null) ? $config['webinarStream'] : [];
            $viewers = is_array($room['viewers']) ? $room['viewers'] : [];
            $broadcasterCursor = is_array($room['broadcasterCursor']) ? $room['broadcasterCursor'] : [];
            $outViewers = [];
            foreach ($viewers as $vid => $state) {
                if (!is_array($state)) continue;
                $ice = is_array($state['iceCandidates'] ?? null) ? array_values($state['iceCandidates']) : [];
                $cursor = (int)($broadcasterCursor[$vid] ?? 0);
                $newIce = array_slice($ice, $cursor);
                $broadcasterCursor[$vid] = count($ice);
                $outViewers[] = [
                    'viewerId' => (string)$vid,
                    'answer' => $state['answer'] ?? null,
                    'newIce' => $newIce,
                ];
            }
            $room['broadcasterCursor'] = $broadcasterCursor;
            $chat = ($cfg['chatEnabled'] ?? true) === false ? [] : array_slice(array_values($room['chat']), -50);
            $qa = ($cfg['qaEnabled'] ?? true) === false ? [] : array_slice(array_values($room['qa']), -100);
            $attendees = array_values(is_array($room['attendees']) ? $room['attendees'] : []);

            return ['result' => RosieHttpResponse::json([
                'viewers' => $outViewers,
                'attendees' => $attendees,
                'status' => ($room['status'] ?? 'scheduled'),
                'chat' => $chat,
                'qa' => $qa,
            ]), 'room' => $room];
        });
    }

    return RosieHttpResponse::json(['ok' => false, 'error' => 'missing_or_invalid_role'], 400);
}

function handle_signal_post(string $slug, array $body): RosieHttpResponse
{
    $type = (string)($body['type'] ?? '');

    if (in_array($type, SIGNAL_ADMIN_TYPES, true)) {
        $admin = get_admin_session();
        if (!$admin) return RosieHttpResponse::json(['ok' => false, 'error' => 'unauthorized'], 401);
        $found = signal_get_event($slug, true);
        if (!$found) return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_found'], 404);
        $item = $found['item'];
        $config = $found['config'];

        if ($type === 'start') {
            $eff = effective_live_status($config);
            if ($eff === 'ended' || $eff === 'cancelled') {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'event_closed'], 409);
            }
            if (empty($config['isOnline'])) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_online'], 409);
            }
            $ws = is_array($config['webinarStream'] ?? null) ? $config['webinarStream'] : [];
            if (($ws['source'] ?? '') === 'external') {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'external_stream_configured'], 409);
            }
            if (!persist_live_status_in_content($slug, 'live')) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'event_status_unavailable'], 503);
            }
            return with_room($slug, $config, function (array $room) {
                $room['status'] = 'live';
                return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
            });
        }

        if ($type === 'end') {
            persist_live_status_in_content($slug, 'ended');
            return with_room($slug, $config, function (array $room) {
                $room['status'] = 'ended';
                return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
            });
        }

        $viewerId = (string)($body['viewerId'] ?? '');
        if (!preg_match('/^v-[a-zA-Z0-9_-]{8,100}$/', $viewerId)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_viewer_id'], 400);
        }
        $room = null;
        return with_room($slug, $config, function (array &$room) use ($type, $viewerId, $body) {
            $att = get_attendee_and_touch($room, $viewerId, ms_now());
            if (!$att) return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'attendee_required'], 401), 'room' => null];
            if (($room['status'] ?? '') !== 'live') {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'broadcast_not_live'], 409), 'room' => $room];
            }
            $offers = is_array($room['offers']) ? $room['offers'] : [];
            $bIce = is_array($room['broadcasterIce']) ? $room['broadcasterIce'] : [];
            if ($type === 'offer') {
                $sdp = is_array($body['sdp'] ?? null) ? $body['sdp'] : null;
                if (!valid_sdp_desc($sdp, 'offer')) {
                    return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_offer'], 400), 'room' => null];
                }
                $offers[$viewerId] = $sdp;
                $room['offers'] = $offers;
                if (!isset($bIce[$viewerId]) || !is_array($bIce[$viewerId])) $bIce[$viewerId] = [];
                $room['broadcasterIce'] = $bIce;
            } else {
                $cand = $body['candidate'] ?? null;
                if (!valid_ice($cand)) {
                    return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_candidate'], 400), 'room' => null];
                }
                $list = isset($bIce[$viewerId]) && is_array($bIce[$viewerId]) ? $bIce[$viewerId] : [];
                $list[] = $cand;
                if (count($list) > 250) $list = array_slice($list, -250);
                $bIce[$viewerId] = $list;
                $room['broadcasterIce'] = $bIce;
            }
            return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
        });
    }

    if ($type === 'qa-answer') {
        $admin = get_admin_session();
        if (!$admin) return RosieHttpResponse::json(['ok' => false, 'error' => 'unauthorized'], 401);
        $found = signal_get_event($slug, true);
        if (!$found) return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_found'], 404);
        $config = $found['config'];
        $qid = (string)($body['questionId'] ?? '');
        if (!preg_match('/^q-[a-f0-9]{16}$/', $qid)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_question_id'], 400);
        }
        return with_room($slug, $config, function (array $room) use ($qid) {
            $qa = is_array($room['qa']) ? $room['qa'] : [];
            $foundQ = false;
            foreach ($qa as $i => $q) {
                if (is_array($q) && ($q['id'] ?? '') === $qid) {
                    $qa[$i]['answered'] = true;
                    $foundQ = true;
                    break;
                }
            }
            if (!$foundQ) return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'question_not_found'], 404), 'room' => null];
            $room['qa'] = $qa;
            return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
        });
    }

    if (!in_array($type, SIGNAL_VIEWER_TYPES, true)) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'unknown_type'], 400);
    }

    $found = signal_get_event($slug, false);
    if (!$found) return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_found'], 404);
    $item = $found['item'];
    $config = $found['config'];

    $viewerId = (string)($body['viewerId'] ?? '');
    if (!preg_match('/^v-[a-zA-Z0-9_-]{8,100}$/', $viewerId)) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_viewer_id'], 400);
    }

    if ($type === 'register') {
        $rate = rate_limit_check_and_record('academy-enroll:' . client_ip(), 40, 600, false);
        if ($rate['limited']) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_attempts'], 429)->withHeader('Retry-After', (string)$rate['retry_after']);
        }
        $name = clean_text((string)($body['name'] ?? ''), 80);
        $submittedEmail = strtolower(trim((string)($body['email'] ?? '')));
        if (mb_strlen($name, 'UTF-8') < 2 || !preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]+$/', $submittedEmail)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_attendee'], 400);
        }
        $eff = effective_live_status($config);
        if ($eff === 'ended' || $eff === 'cancelled') {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'event_closed'], 409);
        }
        if (empty($config['isOnline'])) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'event_not_online'], 409);
        }

        $session = get_session();
        $free = is_free_price($item['price'] ?? null);
        if (!$free && !has_granted_reservation(get_all_reservations(), $slug, $session)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => $session ? 'payment_pending' : 'sign_in_required'], 403);
        }

        $ws = is_array($config['webinarStream'] ?? null) ? $config['webinarStream'] : [];
        $isExternalWorkshop = (($item['type'] ?? '') === 'workshop') && (($ws['source'] ?? '') === 'external');
        $joinUrl = null;
        if ($isExternalWorkshop) {
            $meet = safe_external_https_url($config['meetLink'] ?? null);
            if (!$meet) return RosieHttpResponse::json(['ok' => false, 'error' => 'meeting_unavailable'], 503);
            $joinUrl = $meet;
        }

        $capacity = (int)($config['capacity'] ?? 0);
        $maxViewers = (int)($ws['maxViewers'] ?? 0);

        $out = with_room($slug, $config, function (array &$room) use ($viewerId, $name, $submittedEmail, $session, $item, $config, $free, $capacity, $maxViewers, $isExternalWorkshop, $joinUrl, &$slug) {
            prune_room_attendees($room, ms_now());
            if (($room['status'] ?? '') === 'ended') {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'event_closed'], 409), 'room' => null];
            }
            if ($maxViewers > 0 && count((array)$room['attendees']) >= $maxViewers && !isset($room['attendees'][$viewerId])) {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'viewer_limit'], 409), 'room' => $room];
            }

            // ساخت یا تکمیل رزرو کاربر
            $emailForRes = $session ? strtolower(trim((string)$session['email'])) : $submittedEmail;
            try {
                create_reservation([
                    'eventSlug' => $slug,
                    'eventType' => in_array($item['type'] ?? '', ['course', 'workshop', 'webinar'], true) ? $item['type'] : 'webinar',
                    'eventTitle' => is_array($item['title'] ?? null) ? $item['title'] : ['fa' => '', 'en' => ''],
                    'startsAt' => (string)($config['startsAt'] ?? now_iso()),
                    'capacity' => $capacity,
                    'userId' => $session['id'] ?? null,
                    'name' => $name,
                    'email' => $emailForRes,
                    'accessGranted' => $free || true, // چون پیش از این مجوز بررسی شد (رایگان یا accessGranted از قبل داشت)
                    'paymentRequired' => !$free,
                    'source' => 'live',
                ]);
            } catch (RuntimeException $e) {
                if ($e->getMessage() === 'event_full') {
                    return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'event_full'], 409), 'room' => null];
                }
            }

            $attendees = (array)$room['attendees'];
            $existing = isset($attendees[$viewerId]) && is_array($attendees[$viewerId]) ? $attendees[$viewerId] : null;
            $attendees[$viewerId] = [
                'viewerId' => $viewerId,
                'name' => $name,
                'email' => $emailForRes,
                'joinedAt' => $existing['joinedAt'] ?? now_iso(),
                'lastSeen' => ms_now(),
            ];
            $room['attendees'] = $attendees;

            $resp = $isExternalWorkshop
                ? RosieHttpResponse::json(['ok' => true, 'joinUrl' => $joinUrl])
                : RosieHttpResponse::json(['ok' => true]);
            return ['result' => $resp, 'room' => $room];
        });
        return $out;
    }

    // بقیهٔ عملیات بیننده: join, answer, ice-viewer, chat, qa
    $now = ms_now();
    return with_room($slug, $config, function (array &$room) use ($type, $viewerId, $body, $config, $now, $slug) {
        $att = get_attendee_and_touch($room, $viewerId, $now);
        if (!$att) return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'attendee_required'], 401), 'room' => null];
        if (($room['status'] ?? '') === 'ended') {
            return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'event_closed'], 409), 'room' => null];
        }
        $ws = is_array($config['webinarStream'] ?? null) ? $config['webinarStream'] : [];
        $viewers = (array)$room['viewers'];
        $state = isset($viewers[$viewerId]) && is_array($viewers[$viewerId]) ? $viewers[$viewerId] : ['answer' => null, 'iceCandidates' => [], 'lastSeen' => $now];

        if ($type === 'join') {
            $state['iceCandidates'] = [];
            $state['lastSeen'] = $now;
            $viewers[$viewerId] = $state;
            $room['viewers'] = $viewers;
            return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
        }

        if ($type === 'answer') {
            if (!isset($viewers[$viewerId])) {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'join_required'], 409), 'room' => $room];
            }
            $sdp = is_array($body['answer'] ?? null) ? $body['answer'] : (is_array($body['sdp'] ?? null) ? $body['sdp'] : null);
            if (!valid_sdp_desc($sdp, 'answer')) {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_answer'], 400), 'room' => $room];
            }
            $state['answer'] = $sdp;
            $state['lastSeen'] = $now;
            $viewers[$viewerId] = $state;
            $room['viewers'] = $viewers;
            return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
        }

        if ($type === 'ice-viewer') {
            if (!isset($viewers[$viewerId])) {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'join_required'], 409), 'room' => $room];
            }
            $cand = $body['candidate'] ?? null;
            if (!valid_ice($cand)) {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_candidate'], 400), 'room' => $room];
            }
            $list = is_array($state['iceCandidates'] ?? null) ? $state['iceCandidates'] : [];
            $list[] = $cand;
            if (count($list) > 250) $list = array_slice($list, -250);
            $state['iceCandidates'] = $list;
            $state['lastSeen'] = $now;
            $viewers[$viewerId] = $state;
            $room['viewers'] = $viewers;
            return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
        }

        if ($type === 'chat') {
            if (($ws['chatEnabled'] ?? true) === false) {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'chat_disabled'], 409), 'room' => $room];
            }
            $rate = rate_limit_check_and_record('chat-message:' . $slug . ':' . $viewerId, 30, 60, true);
            if ($rate['limited']) {
                return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_messages'], 429), 'room' => null];
            }
            $text = trim(clean_text((string)($body['text'] ?? ($body['message'] ?? '')), 300));
            if ($text === '') return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'empty_message'], 400), 'room' => null];
            $chat = is_array($room['chat']) ? array_values($room['chat']) : [];
            $chat[] = [
                'id' => 'c-' . rand_hex(8),
                'viewerId' => $viewerId,
                'name' => (string)($att['name'] ?? ''),
                'text' => $text,
                'ts' => $now,
            ];
            if (count($chat) > 200) $chat = array_slice($chat, -200);
            $room['chat'] = $chat;
            return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
        }

        // qa
        if (($ws['qaEnabled'] ?? true) === false) {
            return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'qa_disabled'], 409), 'room' => $room];
        }
        $rate = rate_limit_check_and_record('chat-message:' . $slug . ':' . $viewerId, 30, 60, true);
        if ($rate['limited']) {
            return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_messages'], 429), 'room' => null];
        }
        $question = trim(clean_text((string)($body['question'] ?? ($body['text'] ?? '')), 500));
        if ($question === '') return ['result' => RosieHttpResponse::json(['ok' => false, 'error' => 'empty_question'], 400), 'room' => null];
        $qa = is_array($room['qa']) ? array_values($room['qa']) : [];
        $qa[] = [
            'id' => 'q-' . rand_hex(8),
            'viewerId' => $viewerId,
            'name' => (string)($att['name'] ?? ''),
            'question' => $question,
            'answered' => false,
            'ts' => $now,
        ];
        if (count($qa) > 300) $qa = array_slice($qa, -300);
        $room['qa'] = $qa;
        return ['result' => RosieHttpResponse::json(['ok' => true]), 'room' => $room];
    });
}

/**
 * نقطهٔ ورود مسیرهای /api/webinar/<slug>/signal و /api/webinar/<slug>/stream
 */
function handle_webinar_routes(string $method, string $subPath, array $query): ?RosieHttpResponse
{
    if (!preg_match('#^/webinar/([^/]+)/(signal|stream)$#', $subPath, $m)) return null;
    $slug = rawurldecode($m[1]);
    $action = $m[2];

    if ($action === 'signal') {
        if ($method === 'GET') return handle_signal_get($slug, array_merge($_GET, $query));
        if ($method === 'POST') {
            $raw = file_get_contents('php://input');
            $raw = $raw === false ? '' : $raw;
            if (strlen($raw) > 512 * 1024) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'payload_too_large'], 413);
            }
            $body = json_decode($raw, true);
            if (!is_array($body)) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_json'], 400);
            }
            try {
                return handle_signal_post($slug, $body);
            } catch (Throwable $e) {
                error_log('signal error: ' . $e->getMessage());
                return RosieHttpResponse::json(['ok' => false, 'error' => 'signal_error'], 500);
            }
        }
        return null;
    }

    if ($action === 'stream' && $method === 'GET') {
        return handle_webinar_stream($slug, $query);
    }
    return null;
}

function handle_webinar_stream(string $slug, array $query): RosieHttpResponse
{
    $content = get_content();
    $event = null;
    foreach (($content['education'] ?? []) as $item) {
        if (is_array($item) && ($item['slug'] ?? '') === $slug && ($item['type'] ?? '') === 'webinar' && is_published_education($item)) {
            $event = $item;
            break;
        }
    }
    $ws = is_array($event['liveEvent']['webinarStream'] ?? null) ? $event['liveEvent']['webinarStream'] : [];
    $base = safe_external_https_url(($ws['source'] ?? '') === 'external' ? ($ws['hlsUrl'] ?? null) : null);
    if (!$event || !$base) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'stream_not_configured'], 404);
    }

    if (!is_free_price($event['price'] ?? null) && !has_granted_reservation(get_all_reservations(), $slug, get_session())) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'access_denied'], 403);
    }

    $url = $base;
    $resource = $query['resource'] ?? $_GET['resource'] ?? null;
    if ($resource !== null) {
        if (!is_string($resource) || strlen($resource) > 2048) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_stream_resource'], 400);
        }
        $rUrl = safe_external_https_url($resource);
        $baseHost = strtolower((string)(parse_url($base, PHP_URL_HOST) ?? ''));
        $rHost = $rUrl ? strtolower((string)(parse_url($rUrl, PHP_URL_HOST) ?? '')) : '';
        $basePort = parse_url($base, PHP_URL_PORT);
        $rPort = $rUrl ? parse_url($rUrl, PHP_URL_PORT) : null;
        if (!$rUrl || $rHost !== $baseHost || $rPort !== $basePort) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_stream_resource'], 400);
        }
        $url = $rUrl;
    }

    $headers = ['Accept: */*'];
    $rangeHeader = $_SERVER['HTTP_RANGE'] ?? null;
    if ($rangeHeader) {
        if (!preg_match('/^bytes=\d+-\d*$/', (string)$rangeHeader)) {
            $r = RosieHttpResponse::json(['ok' => false, 'error' => 'range_not_satisfiable'], 416);
            $r->withHeader('Accept-Ranges', 'bytes');
            return $r;
        }
        $headers[] = 'Range: ' . $rangeHeader;
    }

    if (!function_exists('curl_init')) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'curl_unavailable'], 503);
    }

    $respHeaders = [];
    $bodyBuf = '';
    $bodyTooBig = false;
    $isPlaylistCandidate = (bool)preg_match('/\.m3u8($|\?)/i', (string)parse_url($url, PHP_URL_PATH));

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 25,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_USERAGENT => 'RosieHlsProxy/1.0',
        CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$respHeaders) {
            $len = strlen($line);
            $trim = trim($line);
            if (strpos($line, ':') !== false) {
                [$k, $v] = explode(':', $line, 2);
                $respHeaders[strtolower(trim($k))] = trim($v);
            }
            return $len;
        },
        CURLOPT_WRITEFUNCTION => function ($ch, $chunk) use (&$bodyBuf, &$bodyTooBig, $isPlaylistCandidate) {
            $limit = $isPlaylistCandidate ? 2 * 1024 * 1024 : 32 * 1024 * 1024;
            if (strlen($bodyBuf) + strlen($chunk) > $limit) {
                $bodyTooBig = true;
                return 0;
            }
            $bodyBuf .= $chunk;
            return strlen($chunk);
        },
    ]);

    $okExec = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $contentType = strtolower(trim((string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE)));
    curl_close($ch);

    if ($status >= 300 && $status < 400) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'stream_redirect_not_allowed'], 502);
    }
    if ($okExec === false && !$bodyTooBig) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'stream_upstream_failed'], 502);
    }

    $isPlaylist = $isPlaylistCandidate || str_contains($contentType, 'mpegurl');
    if ($isPlaylist) {
        if ($bodyTooBig || strlen($bodyBuf) > 2 * 1024 * 1024) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'playlist_too_large'], 502);
        }
        if ($status < 200 || $status >= 300) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'stream_upstream_failed'], 502);
        }

        $proxyOrigin = (is_https_request() ? 'https' : 'http') . '://' . trim(explode(',', (string)($_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost'))[0]);
        $proxyBase = $proxyOrigin . '/api/webinar/' . rawurlencode($slug) . '/stream?resource=';
        $baseOriginHost = strtolower((string)(parse_url($base, PHP_URL_HOST) ?? ''));
        $baseOriginPort = parse_url($base, PHP_URL_PORT);

        $resolve = function (string $uri) use ($url, $base, $baseOriginHost, $baseOriginPort, $proxyBase): ?string {
            if ($uri === '') return null;
            if (str_starts_with($uri, '/')) {
                $originOnly = parse_url($base, PHP_URL_SCHEME) . '://' . parse_url($base, PHP_URL_HOST) . (parse_url($base, PHP_URL_PORT) ? ':' . parse_url($base, PHP_URL_PORT) : '');
                $abs = $originOnly . $uri;
            } elseif (preg_match('#^https?://#i', $uri)) {
                $abs = $uri;
            } else {
                $baseDir = preg_replace('#/[^/]*$#', '/', $url);
                $abs = $baseDir . $uri;
            }
            $safe = safe_external_https_url($abs);
            if (!$safe) return null;
            if (strtolower((string)parse_url($safe, PHP_URL_HOST)) !== $baseOriginHost) return null;
            if (parse_url($safe, PHP_URL_PORT) !== $baseOriginPort) return null;
            return $proxyBase . rawurlencode($safe);
        };

        $outLines = [];
        foreach (preg_split('/\r?\n/', $bodyBuf) as $line) {
            $trimmed = trim($line);
            if ($trimmed === '') { $outLines[] = $line; continue; }
            if (str_starts_with($trimmed, '#')) {
                $invalid = false;
                $rewritten = preg_replace_callback('/URI="([^"]+)"/', function ($m) use ($resolve, &$invalid) {
                    $next = $resolve($m[1]);
                    if (!$next) { $invalid = true; return 'URI=""'; }
                    return 'URI="' . $next . '"';
                }, $line);
                if ($invalid) {
                    return RosieHttpResponse::json(['ok' => false, 'error' => 'unsupported_playlist_target'], 502);
                }
                $outLines[] = $rewritten;
                continue;
            }
            $next = $resolve($trimmed);
            if (!$next) return RosieHttpResponse::json(['ok' => false, 'error' => 'unsupported_playlist_target'], 502);
            $outLines[] = $next;
        }

        $r = new RosieHttpResponse();
        $r->status = 200;
        $r->body = implode("\n", $outLines);
        $r->withHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8')
          ->withHeader('Cache-Control', 'private, no-store')
          ->withHeader('X-Content-Type-Options', 'nosniff');
        return $r;
    }

    if ($status !== 200 && $status !== 206) {
        return RosieHttpResponse::json(['ok' => false, 'error' => $status === 404 ? 'stream_not_found' : 'stream_upstream_failed'], $status === 404 ? 404 : 502);
    }

    $allowedTypes = ['video/mp2t', 'video/mp4', 'audio/mp2t', 'audio/mp4', 'audio/aac', 'audio/mpeg', 'application/octet-stream', 'application/aac', 'application/id3', 'application/mp4'];
    $shortType = trim(explode(';', $contentType)[0]);
    if ($shortType !== '' && !in_array($shortType, $allowedTypes, true) && !str_starts_with($shortType, 'video/')) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_stream_response'], 502);
    }

    $r = new RosieHttpResponse();
    $r->status = $status;
    $r->body = $bodyBuf;
    $r->withHeader('Content-Type', $contentType ?: 'video/mp2t')
      ->withHeader('Content-Length', (string)strlen($bodyBuf))
      ->withHeader('Cache-Control', 'private, no-store')
      ->withHeader('Content-Disposition', 'inline')
      ->withHeader('X-Content-Type-Options', 'nosniff')
      ->withHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (isset($respHeaders['content-range'])) {
        $r->withHeader('Content-Range', (string)$respHeaders['content-range']);
    }
    if (isset($respHeaders['accept-ranges'])) {
        $r->withHeader('Accept-Ranges', (string)$respHeaders['accept-ranges']);
    }
    return $r;
}
