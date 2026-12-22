<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/content.php';
require_once dirname(__DIR__) . '/reservations.php';
require_once dirname(__DIR__) . '/media.php';
require_once dirname(__DIR__) . '/auth.php';

function require_admin_with_csrf(string $method): array
{
    $admin = require_admin_or_stop();
    verify_csrf_or_stop($method);
    return $admin;
}

function handle_admin_routes(string $method, string $subPath, array $query): ?RosieHttpResponse
{
    // ── سند محتوای سایت (CMS) با قفل نسخه ETag ──────────────
    if ($subPath === '/admin/content') {
        if ($method === 'GET') {
            require_admin_or_stop();
            [$content, $etag] = get_content_with_etag();
            return RosieHttpResponse::json($content)->withHeader('ETag', '"' . $etag . '"');
        }

        if ($method === 'PUT') {
            require_admin_with_csrf('PUT');
            $raw = file_get_contents('php://input');
            $len = (int)(($_SERVER['CONTENT_LENGTH'] ?? $_SERVER['HTTP_CONTENT_LENGTH'] ?? 0));
            if ($len > 5 * 1024 * 1024 || strlen((string)$raw) > 5 * 1024 * 1024) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'payload_too_large'], 413);
            }
            $body = json_decode((string)$raw, true);
            $requiredCollections = [
                'productFamilies', 'categories', 'spaces', 'artists', 'patterns', 'products', 'portfolios',
                'education', 'stories', 'collections', 'homeSections', 'banners', 'seo', 'announcementBars',
            ];
            $valid = is_array($body);
            if ($valid) {
                foreach ($requiredCollections as $k) {
                    if (!isset($body[$k]) || !is_array($body[$k])) { $valid = false; break; }
                }
                if (isset($body['portfolioCategories']) && !is_array($body['portfolioCategories'])) $valid = false;
                if (!isset($body['hero']) || (!is_array($body['hero']) && !is_object($body['hero']))) $valid = false;
            }
            if (!$valid) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_payload'], 400);
            }

            $safe = sanitize_deep($body);
            $issues = validate_site_content_relations($safe);
            if (!empty($issues)) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_relationships', 'issues' => $issues], 422);
            }

            $match = extract_if_match_from_server();
            if ($match === null) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'precondition_required'], 428);
            }

            [$current] = get_content_with_etag();
            $familyGuard = check_removed_family_guard($current, $safe);
            if ($familyGuard !== null) return $familyGuard;

            try {
                $newEtag = save_content_cas($safe, $match);
            } catch (RuntimeException $e) {
                if ($e->getMessage() === 'etag_conflict') {
                    return RosieHttpResponse::json(['ok' => false, 'error' => 'etag_conflict'], 409);
                }
                return RosieHttpResponse::json(['ok' => false, 'error' => 'storage_write_failed'], 500);
            }

            $res = RosieHttpResponse::json(['ok' => true, 'data' => $safe]);
            $res->withHeader('ETag', '"' . $newEtag . '"');
            return $res;
        }

        if ($method === 'DELETE') {
            require_admin_with_csrf('DELETE');
            $match = extract_if_match_from_server();
            if ($match === null) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'precondition_required'], 428);
            }
            $seed = seed_content_array();
            try {
                $newEtag = save_content_cas($seed, $match);
            } catch (RuntimeException $e) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'etag_conflict'], 409);
            }
            return RosieHttpResponse::json(['ok' => true])->withHeader('ETag', '"' . $newEtag . '"');
        }
    }

    // ── لیست رزروها و تأیید دستی پرداخت/دسترسی ──────────────
    if ($subPath === '/admin/reservations') {
        require_admin_or_stop();
        if ($method === 'GET') {
            $stored = get_all_reservations();
            $content = get_content();
            $edu = is_array($content['education'] ?? null) ? $content['education'] : [];
            $bySlug = [];
            foreach ($edu as $item) if (is_array($item) && isset($item['slug'])) $bySlug[$item['slug']] = $item;
            $out = [];
            foreach ($stored as $r) {
                if (!isset($r['paymentRequired']) || $r['paymentRequired'] === null) {
                    $it = $bySlug[$r['eventSlug']] ?? null;
                    $r['paymentRequired'] = $it ? !is_free_price($it['price'] ?? null) : false;
                }
                $out[] = $r;
            }
            usort($out, fn($a, $b) => strcmp((string)$a['startsAt'], (string)$b['startsAt']));
            return RosieHttpResponse::json(['ok' => true, 'reservations' => $out]);
        }
        if ($method === 'PATCH') {
            $body = json_decode_request_body();
            if (!isset($body['id']) || !is_string($body['id'])) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_reservation'], 400);
            }
            $allowedStatus = ['reserved', 'cancelled', 'attended'];
            $hasAccess = isset($body['accessGranted']) && is_bool($body['accessGranted']);
            $hasStatus = isset($body['status']) && in_array($body['status'], $allowedStatus, true);
            if (!$hasAccess && !$hasStatus) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_reservation_update'], 400);
            }
            try {
                $updated = update_reservation_patch($body['id'], $body);
            } catch (Throwable $e) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_reservation_update'], 400);
            }
            if (!$updated) return RosieHttpResponse::json(['ok' => false, 'error' => 'reservation_not_found'], 404);
            return RosieHttpResponse::json(['ok' => true, 'reservation' => $updated]);
        }
    }

    // ── ورودی‌ها (سایت، ورکشاپ، آکادمی — هر کدام جدا) ─────────
    if ($subPath === '/admin/intake' && $method === 'GET') {
        require_admin_or_stop();
        return RosieHttpResponse::json(build_intake_payload());
    }

    // ── فهرست تصاویر موجود در پوشهٔ images هاست ─────────────
    if ($subPath === '/admin/media-library' && $method === 'GET') {
        require_admin_or_stop();
        return RosieHttpResponse::json(['ok' => true, 'files' => list_public_media_library(400)]);
    }

    // ── آپلود عکس عمومی ─────────────────────────────────────
    if ($subPath === '/admin/upload' && $method === 'POST') {
        check_upload_access_and_rate('upload-image');
        // آپلود تکه‌ای
        if (isset($query['chunk']) || isset($_GET['chunk'])) {
            return handle_chunked_endpoint('image', $query ?: $_GET);
        }
        $file = upload_file_from_request('file');
        if (!$file) return RosieHttpResponse::json(['ok' => false, 'error' => 'missing_file'], 400);
        $mime = $file['type'] !== '' ? $file['type'] : guess_mime_from_ext(pathinfo((string)$file['name'], PATHINFO_EXTENSION));
        if (!image_rule_for_type((string)$mime)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'unsupported_type'], 415);
        }
        try {
            $saved = store_image_from_path($file['tmp_name'], (string)$mime);
            return RosieHttpResponse::json($saved);
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            $status = $msg === 'file_too_large' ? 413 : 415;
            return RosieHttpResponse::json(['ok' => false, 'error' => $msg], $status);
        }
    }

    // ── جلسهٔ آپلود ویدیوی دوره (حالت proxy در هاست PHP — بدون نیاز به فضای ذخیره‌سازی ابری) ──
    if ($subPath === '/admin/academy/upload-video/session' && $method === 'POST') {
        check_upload_access_and_rate('upload-video');
        return RosieHttpResponse::json(['ok' => true, 'mode' => 'proxy']);
    }

    // ── آپلود ویدیوی دوره‌ها و فیلم‌های بنر (عمومی و خصوصی) ────
    if ($subPath === '/admin/academy/upload-video' && $method === 'POST') {
        check_upload_access_and_rate('upload-video');
        $q = array_merge($_GET, $query);
        if (isset($q['chunk'])) {
            return handle_chunked_endpoint('video', $q);
        }

        $file = upload_file_from_request('file');
        if (!$file) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'missing_file'], 400);
        }
        if (isset($file['error']) && (int)$file['error'] !== UPLOAD_ERR_OK) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'file_too_large'], 413);
        }
        $mime = video_mime_from_name_or_type((string)$file['name'], (string)($file['type'] ?? ''));
        if (!$mime) return RosieHttpResponse::json(['ok' => false, 'error' => 'unsupported_video_type'], 415);

        $isPublicFilm = (($_POST['fileType'] ?? ($q['fileType'] ?? '')) === 'video');
        try {
            $saved = $isPublicFilm
                ? store_public_video_from_path($file['tmp_name'], $mime)
                : store_video_from_path($file['tmp_name'], (int)$file['size'], $mime);
            return RosieHttpResponse::json(['ok' => true] + $saved);
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            $status = $msg === 'file_too_large' ? 413 : 415;
            return RosieHttpResponse::json(['ok' => false, 'error' => $msg], $status);
        }
    }

    // ── مدیریت فایل کتاب‌های کتابخانه ──────────────────────
    if ($subPath === '/admin/library') {
        if ($method === 'POST') {
            check_upload_access_and_rate('upload-library');
            $q = array_merge($_GET, $query);
            if (isset($q['chunk'])) {
                return handle_chunked_endpoint('book', $q);
            }
            $file = upload_file_from_request('file');
            if (!$file) return RosieHttpResponse::json(['ok' => false, 'error' => 'missing_file'], 400);
            if (isset($file['error']) && (int)$file['error'] !== UPLOAD_ERR_OK) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'file_too_large'], 413);
            }
            $bookId = clean_text((string)($file['fields']['bookId'] ?? ($_POST['bookId'] ?? '')), 64);
            try {
                $saved = store_book_from_path($file['tmp_name'], (string)$file['name'], $bookId);
                unset($saved['storageKey']);
                return RosieHttpResponse::json($saved);
            } catch (RuntimeException $e) {
                $msg = $e->getMessage();
                $status = $msg === 'file_too_large' ? 413 : 415;
                return RosieHttpResponse::json(['ok' => false, 'error' => $msg, 'allowed' => array_column(LIBRARY_FORMATS_PHP, 'ext')], $status);
            }
        }
        if ($method === 'DELETE') {
            require_admin_or_stop();
            $slug = trim((string)($query['slug'] ?? ($_GET['slug'] ?? '')));
            $fileFlag = (string)($query['file'] ?? ($_GET['file'] ?? ''));
            if ($slug === '' || $fileFlag !== '1') {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_request'], 400);
            }
            $content = get_content();
            foreach (($content['library'] ?? []) as $book) {
                if (is_array($book) && ($book['slug'] ?? '') === $slug) {
                    if (!empty($book['storageKey']) && is_string($book['storageKey'])) {
                        delete_object_key($book['storageKey']);
                    }
                    break;
                }
            }
            return RosieHttpResponse::json(['ok' => true]);
        }
    }

    return null;
}

function upload_file_from_request(string $field): ?array
{
    if (isset($_FILES[$field]) && is_array($_FILES[$field]) && is_uploaded_file_or_local($_FILES[$field]['tmp_name'] ?? '')) {
        $_FILES[$field]['fields'] = $_POST;
        return $_FILES[$field];
    }
    // پشتیبانی برای اجرای بدون SAPI آپلود (مثل تست از طریق POST فیلد)
    if (!empty($_POST[$field]) && is_string($_POST[$field]) && is_file($_POST[$field])) {
        return [
            'tmp_name' => $_POST[$field],
            'name' => (string)($_POST[$field . '_name'] ?? basename($_POST[$field])),
            'size' => (int)filesize($_POST[$field]),
            'type' => (string)($_POST[$field . '_type'] ?? ''),
            'error' => 0,
            'fields' => $_POST,
        ];
    }
    return null;
}

function is_uploaded_file_or_local(string $path): bool
{
    if ($path === '') return false;
    if (function_exists('is_uploaded_file') && is_uploaded_file($path)) return true;
    return is_file($path);
}

function guess_mime_from_ext(string $ext): string
{
    switch (strtolower($ext)) {
        case 'jpg': case 'jpeg': return 'image/jpeg';
        case 'png': return 'image/png';
        case 'webp': return 'image/webp';
        case 'avif': return 'image/avif';
        default: return 'application/octet-stream';
    }
}

function extract_if_match_from_server(): ?string
{
    $raw = (string)($_SERVER['HTTP_IF_MATCH'] ?? '');
    if ($raw === '') return null;
    $tag = trim($raw);
    for ($i = 0; $i < 4; $i++) {
        $next = $tag;
        if (str_starts_with($tag, 'W/')) $next = substr($tag, 2);
        elseif (str_starts_with($tag, '"') && str_ends_with($tag, '"') && strlen($tag) >= 2) $next = substr($tag, 1, -1);
        elseif (str_starts_with($tag, '"')) $next = substr($tag, 1);
        if ($next === $tag) break;
        $tag = $next;
    }
    return $tag;
}

function check_removed_family_guard(array $current, array $next): ?RosieHttpResponse
{
    $incoming = ids_set($next['productFamilies'] ?? []);
    $currentFamilies = is_array($current['productFamilies'] ?? null) ? $current['productFamilies'] : [];
    foreach ($currentFamilies as $family) {
        if (!is_array($family)) continue;
        $fid = (string)($family['id'] ?? '');
        if ($fid === '' || isset($incoming[$fid])) continue;

        $products = 0;
        foreach (($next['products'] ?? []) as $p) if (is_array($p) && ($p['familyId'] ?? null) === $fid) $products++;
        $artistSignups = 0;
        foreach (($next['artists'] ?? []) as $a) {
            if (is_array($a) && !empty($a['signupFamilies']) && is_array($a['signupFamilies']) && in_array($fid, $a['signupFamilies'], true)) $artistSignups++;
        }
        $refs = ['products' => $products, 'artistSignups' => $artistSignups, 'marketplaceAssets' => 0, 'openUploads' => 0];
        if ($products > 0 || $artistSignups > 0) {
            return RosieHttpResponse::json([
                'ok' => false,
                'error' => 'product_family_in_use',
                'familyId' => $fid,
                'references' => $refs,
            ], 409);
        }
    }
    return null;
}

/**
 * مدیریت مشترک آپلود تکه‌ای برای ویدیو، کتاب و عکس.
 * پارامترهای کوئری: uploadId, index, total, size (حجم کل فایل نهایی), mime, name (نام فایل), bookId (اختیاری)
 */
function handle_chunked_endpoint(string $kind, array $q): RosieHttpResponse
{
    $uploadId = (string)($q['uploadId'] ?? '');
    $index = (int)($q['index'] ?? -1);
    $total = (int)($q['total'] ?? 0);
    $totalSize = (int)($q['size'] ?? 0);

    if ($totalSize > VIDEO_MAX_BYTES) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'file_too_large'], 413);
    }
    if ($kind === 'book' && $totalSize > BOOK_MAX_BYTES) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'file_too_large'], 413);
    }
    if ($kind === 'image' && $totalSize > IMAGE_MAX_BYTES) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'file_too_large'], 413);
    }

    $raw = file_get_contents('php://input');
    if ($raw === false) $raw = '';

    try {
        $res = write_upload_chunk($uploadId, $index, $total, $totalSize, $raw);
    } catch (RuntimeException $e) {
        return RosieHttpResponse::json(['ok' => false, 'error' => $e->getMessage()], 400);
    }

    if (empty($res['done'])) {
        return RosieHttpResponse::json(['ok' => true, 'done' => false, 'received' => $res['received'] ?? 0]);
    }

    $tmpFile = (string)$res['filePath'];
    try {
        if ($kind === 'video') {
            $mime = video_mime_from_name_or_type((string)($q['name'] ?? ''), (string)($q['mime'] ?? ''));
            if (!$mime) throw new RuntimeException('unsupported_video_type');
            $saved = store_video_from_path($tmpFile, (int)$res['size'], $mime);
            cleanup_upload_chunks($uploadId);
            return RosieHttpResponse::json(['ok' => true] + $saved);
        }
        if ($kind === 'book') {
            $name = (string)($q['name'] ?? 'book.pdf');
            $bookId = clean_text((string)($q['bookId'] ?? ''), 64);
            $saved = store_book_from_path($tmpFile, $name, $bookId);
            cleanup_upload_chunks($uploadId);
            unset($saved['storageKey']);
            return RosieHttpResponse::json($saved);
        }
        $mime = (string)($q['mime'] ?? 'image/jpeg');
        $saved = store_image_from_path($tmpFile, $mime);
        cleanup_upload_chunks($uploadId);
        return RosieHttpResponse::json($saved);
    } catch (RuntimeException $e) {
        cleanup_upload_chunks($uploadId);
        $msg = $e->getMessage();
        $status = $msg === 'file_too_large' ? 413 : 415;
        return RosieHttpResponse::json(['ok' => false, 'error' => $msg], $status);
    }
}

/* ── ساخت پاسخ «ورودی‌ها» — هر سه جریان دقیقاً با منطق قبلی ── */

function reservation_intake_row(array $r, array $itemBySlug, array $artistById, array $seatsTaken): array
{
    $paymentRequired = array_key_exists('paymentRequired', $r) ? !empty($r['paymentRequired']) : (!is_free_price($itemBySlug[$r['eventSlug']]['price'] ?? null));
    $paymentDue = $paymentRequired && empty($r['accessGranted']);
    $state = 'confirmed';
    if (($r['status'] ?? '') === 'cancelled') $state = 'cancelled';
    elseif (($r['status'] ?? '') === 'attended') $state = 'attended';
    elseif ($paymentDue) $state = 'pending';
    elseif ($state === 'confirmed' && !array_key_exists('paymentRequired', $r) && isset($itemBySlug[$r['eventSlug']])) {
        if ($paymentDue) $state = 'pending';
    }

    $stream = ($r['eventType'] ?? '') === 'workshop' ? 'workshop' : 'academy';
    $item = $itemBySlug[$r['eventSlug']] ?? null;
    $source = isset($r['source']) && trim((string)$r['source']) !== '' ? trim((string)$r['source']) : 'direct';

    $row = [
        'id' => (string)$r['id'],
        'stream' => $stream,
        'name' => (string)$r['name'],
        'email' => (string)$r['email'],
        'itemSlug' => (string)$r['eventSlug'],
        'itemTitle' => $r['eventTitle'] ?? null,
        'createdAt' => (string)$r['createdAt'],
        'startsAt' => (string)$r['startsAt'],
        'state' => $state,
        'paymentDue' => $paymentDue,
        'source' => $source,
    ];

    if ($item) {
        $le = $item['liveEvent'] ?? [];
        $teacherId = $le['instructorId'] ?? ($item['authorId'] ?? null);
        $teacherName = is_array($teacherId ? ($artistById[$teacherId] ?? null) : null) ? ($artistById[$teacherId]['name']['fa'] ?? null) : null;
        if (!$teacherName) {
            $teacherName = trim((string)($item['ownerName'] ?? '')) ?: ($le['instructorName'] ?? null);
            if (is_array($teacherName)) $teacherName = $teacherName['fa'] ?? null;
        }
        $row['itemPrice'] = is_free_price($item['price'] ?? null) ? 0 : ($item['price']['fa'] ?? null);
        $row['capacity'] = $le['capacity'] ?? null;
        $row['registered'] = $seatsTaken[$item['slug']] ?? ($le['registeredCount'] ?? null);
        $row['teacherName'] = $teacherName;
    }
    return $row;
}

function account_intake_row(array $u): array
{
    $method = (string)($u['method'] ?? 'form');
    $source = !empty($u['source']) ? (string)$u['source'] : ($method === 'google' ? 'google' : ($method === 'email' ? 'email' : 'form'));
    return [
        'id' => (string)$u['id'],
        'stream' => 'site',
        'name' => (string)$u['name'],
        'email' => (string)$u['email'],
        'itemSlug' => '',
        'itemTitle' => null,
        'createdAt' => (string)$u['createdAt'],
        'state' => 'confirmed',
        'paymentDue' => false,
        'source' => $source,
        'role' => (string)$u['role'],
        'method' => $method,
    ];
}

function summarize_intake_rows(array $rows): array
{
    $weekAgo = ms_now() - 7 * 24 * 3600 * 1000;
    $out = [];
    foreach (['site', 'workshop', 'academy'] as $id) {
        $mine = array_values(array_filter($rows, fn($r) => $r['stream'] === $id));
        $total = 0; $week = 0; $pending = 0; $cancelled = 0;
        foreach ($mine as $r) {
            if ($r['state'] !== 'cancelled') {
                $total++;
                $t = strtotime((string)$r['createdAt']);
                if ($t !== false && $t * 1000 >= $weekAgo) $week++;
            } else {
                $cancelled++;
            }
            if ($r['state'] === 'pending') $pending++;
        }
        $out[] = ['stream' => $id, 'total' => $total, 'week' => $week, 'pending' => $pending, 'cancelled' => $cancelled];
    }
    return $out;
}

function by_item_intake_rows(array $rows): array
{
    $map = [];
    foreach ($rows as $r) {
        if ($r['stream'] === 'site' || empty($r['itemSlug']) || $r['state'] === 'cancelled') continue;
        $key = $r['stream'] . ':' . $r['itemSlug'];
        if (!isset($map[$key])) {
            $map[$key] = [
                'slug' => $r['itemSlug'],
                'title' => $r['itemTitle'] ?? null,
                'stream' => $r['stream'],
                'startsAt' => $r['startsAt'] ?? null,
                'total' => 0,
                'pending' => 0,
            ];
        }
        $map[$key]['total']++;
        if ($r['state'] === 'pending') $map[$key]['pending']++;
    }
    $items = array_values($map);
    usort($items, fn($a, $b) => $b['total'] - $a['total']);
    return $items;
}

function build_intake_payload(): array
{
    $content = get_content();
    $reservations = get_all_reservations();
    $users = get_all_users();

    $itemBySlug = [];
    foreach (($content['education'] ?? []) as $item) if (is_array($item) && isset($item['slug'])) $itemBySlug[$item['slug']] = $item;
    $artistById = [];
    foreach (($content['artists'] ?? []) as $a) if (is_array($a) && isset($a['id'])) $artistById[$a['id']] = $a;

    $seatsTaken = [];
    foreach ($reservations as $r) {
        if (($r['status'] ?? '') !== 'cancelled') {
            $slug = (string)$r['eventSlug'];
            $seatsTaken[$slug] = ($seatsTaken[$slug] ?? 0) + 1;
        }
    }

    $regRows = array_map(fn($r) => reservation_intake_row($r, $itemBySlug, $artistById, $seatsTaken), $reservations);
    $accountRows = [];
    foreach ($users as $u) {
        if (in_array($u['role'] ?? '', ['admin', 'artist'], true)) continue;
        $accountRows[] = account_intake_row($u);
    }

    $workshop = array_values(array_filter($regRows, fn($r) => $r['stream'] === 'workshop'));
    $academy = array_values(array_filter($regRows, fn($r) => $r['stream'] === 'academy'));
    $streams = ['site' => $accountRows, 'workshop' => $workshop, 'academy' => $academy];
    $allRows = array_merge($regRows, $accountRows);
    $pending = count(array_filter($regRows, fn($r) => $r['state'] === 'pending'));

    return [
        'ok' => true,
        'streams' => $streams,
        'summary' => summarize_intake_rows($allRows),
        'items' => by_item_intake_rows($regRows),
        'counts' => [
            'site' => count($accountRows),
            'workshop' => count($workshop),
            'academy' => count($academy),
            'pending' => $pending,
        ],
    ];
}
