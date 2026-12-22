<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/content.php';
require_once dirname(__DIR__) . '/reservations.php';
require_once dirname(__DIR__) . '/media.php';
require_once dirname(__DIR__) . '/auth.php';

function empty_404_response(): RosieHttpResponse
{
    $r = new RosieHttpResponse();
    $r->status = 404;
    $r->body = '';
    $r->withHeader('Cache-Control', 'private, no-store');
    return $r;
}

function find_education_by_slug(array $content, string $slug): ?array
{
    foreach (($content['education'] ?? []) as $item) {
        if (is_array($item) && ($item['slug'] ?? null) === $slug) return $item;
    }
    return null;
}

function find_library_book(array $content, string $slug): ?array
{
    foreach (($content['library'] ?? []) as $b) {
        if (is_array($b) && ($b['slug'] ?? null) === $slug) return $b;
    }
    return null;
}

function book_access_info(array $book, array $allReservations, ?array $session): array
{
    $price = $book['price'] ?? null;
    $free = !( (is_array($price) ? (float)($price['fa'] ?? 0) : 0) > 0 || (is_array($price) ? (float)($price['en'] ?? 0) : 0) > 0 );
    $isAdmin = $session !== null && (($session['role'] ?? '') === 'admin');
    $granted = $free || $isAdmin;
    if (!$granted && $session) {
        $granted = has_granted_reservation($allReservations, (string)$book['slug'], $session);
    }
    return [
        'free' => $free,
        'granted' => $granted,
        'needsSignIn' => !$granted && !$session,
        'paymentUrl' => (!$free && is_string($book['paymentUrl'] ?? null) && $book['paymentUrl'] !== '') ? $book['paymentUrl'] : '',
        'price' => is_array($price) ? $price : null,
        'signedIn' => $session !== null,
        'isAdmin' => $isAdmin,
    ];
}

function handle_public_routes(string $method, string $subPath, array $query): ?RosieHttpResponse
{
    if ($subPath === '/health' && $method === 'GET') {
        return RosieHttpResponse::json([
            'ok' => true,
            'service' => 'rosie-atelier',
            'time' => now_iso(),
            'storage' => [
                'backend' => is_mysql_driver() ? 'mysql' : 'sqlite',
                'persistent' => true,
                'writable' => is_dir(storage_root()) && is_writable(storage_root()),
                'redis' => false,
            ],
            'media' => [
                'backend' => 'local-disk',
                'sharedObjectStorageConfigured' => false,
                'note' => 'فایل‌ها روی دیسک هاست ذخیره می‌شوند و ویدیوها با پخش امن از مسیر سرور ارائه می‌شوند.',
            ],
            'admin' => ['configured' => admin_configured()],
        ]);
    }

    // ── محتوای عمومی سایت برای کلاینت Vite (بدون اسرار مدیریتی و اطلاعات شخصی بقیه) ──
    if ($subPath === '/content/public' && $method === 'GET') {
        $content = get_content();
        $pubSite = public_site_content($content);
        return RosieHttpResponse::json([
            'ok' => true,
            'site' => $pubSite,
            'reservations' => public_model_reservations(get_all_reservations(), get_session()),
            'session' => get_session(),
        ]);
    }

    // ── ثبت‌نام دوره، کارگاه و وبینار ───────────────────────
    if ($subPath === '/academy/enroll' && $method === 'POST') {
        $rate = rate_limit_check_and_record('academy-enroll:' . client_ip(), 20, 600, true);
        if ($rate['limited']) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'too_many_attempts', 'retryAfter' => $rate['retry_after']], 429)
                ->withHeader('Retry-After', (string)$rate['retry_after']);
        }
        $body = json_decode_request_body();
        $slug = trim((string)($body['slug'] ?? ''));
        $name = trim((string)($body['name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $rawSource = strtolower(trim((string)($body['source'] ?? 'direct')));
        $allowedSources = ['portfolio', 'academy', 'start', 'home', 'course', 'newsletter', 'bar', 'popup', 'banner', 'direct'];
        $source = in_array($rawSource, $allowedSources, true) ? $rawSource : 'direct';

        if ($slug === '' || mb_strlen($name, 'UTF-8') < 2 || !preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]+$/', $email)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'invalid_payload'], 400);
        }

        $content = get_content();
        $item = find_education_by_slug($content, $slug);
        if (!$item || !is_published_education($item)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'not_found'], 404);
        }
        $status = effective_live_status($item['liveEvent'] ?? null);
        if ($status === 'ended' || $status === 'cancelled') {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'event_closed'], 409);
        }

        $session = get_session();
        $free = is_free_price($item['price'] ?? null);
        $live = is_array($item['liveEvent'] ?? null) ? $item['liveEvent'] : [];
        $type = in_array($item['type'] ?? '', ['course', 'workshop', 'webinar'], true) ? $item['type'] : 'course';
        $capacity = $type === 'course' ? 0 : (int)($live['capacity'] ?? 0);
        $startsAt = isset($live['startsAt']) && is_string($live['startsAt']) && $live['startsAt'] !== '' ? $live['startsAt'] : now_iso();

        try {
            $r = create_reservation([
                'eventSlug' => (string)$item['slug'],
                'eventType' => $type,
                'eventTitle' => is_array($item['title'] ?? null) ? $item['title'] : ['fa' => $name, 'en' => ''],
                'startsAt' => $startsAt,
                'capacity' => $capacity,
                'userId' => $session['id'] ?? null,
                'name' => clean_text($name, 80),
                'email' => $email,
                'accessGranted' => $free,
                'paymentRequired' => !$free,
                'source' => $source,
            ]);
        } catch (RuntimeException $e) {
            if ($e->getMessage() === 'event_full') {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'event_full'], 409);
            }
            return RosieHttpResponse::json(['ok' => false, 'error' => 'storage_error'], 500);
        }

        $granted = !empty($r['accessGranted']);
        $paymentDue = $type !== 'course' ? !$granted : (!$free && !$granted);
        $checkout = null;
        if ($paymentDue) {
            $gatewayUrl = is_string($content['payment']['gatewayUrl'] ?? null) ? $content['payment']['gatewayUrl'] : (is_string($content['site']['payment']['gatewayUrl'] ?? null) ? $content['site']['payment']['gatewayUrl'] : '');
            $checkout = public_checkout_url(
                (string)($item['paymentUrl'] ?? ''),
                $gatewayUrl,
                (string)$item['slug'],
                (float)($item['price']['fa'] ?? 0)
            );
        }

        return RosieHttpResponse::json([
            'ok' => true,
            'enrollment' => [
                'id' => (string)$r['id'],
                'slug' => (string)$item['slug'],
                'title' => $item['title'] ?? ['fa' => '', 'en' => ''],
                'type' => $type,
                'startsAt' => (string)$r['startsAt'],
                'status' => (string)$r['status'],
                'accessGranted' => $granted,
                'paymentDue' => $paymentDue,
                'checkout' => $checkout,
            ],
        ]);
    }

    // ── دسترسی و دریافت فایل کتاب‌های کتابخانه ──────────────
    if ($subPath === '/academy/library' && $method === 'GET') {
        $slug = trim((string)($query['slug'] ?? ($_GET['slug'] ?? '')));
        if ($slug === '') return RosieHttpResponse::json(['ok' => false, 'error' => 'missing_slug'], 400);
        $content = get_content();
        $book = find_library_book($content, $slug);
        if (!$book || ($book['published'] ?? true) === false) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'not_found'], 404);
        }
        $access = book_access_info($book, get_all_reservations(), get_session());
        return RosieHttpResponse::json(['ok' => true, 'access' => $access]);
    }

    if (preg_match('#^/academy/library/([^/]+)/file$#', $subPath, $m) && $method === 'GET') {
        $slug = rawurldecode($m[1]);
        $content = get_content();
        $book = find_library_book($content, $slug);
        if (!$book || ($book['published'] ?? true) === false || empty($book['storageKey']) || !is_string($book['storageKey'])) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'not_found'], 404);
        }
        $access = book_access_info($book, get_all_reservations(), get_session());
        if (!$access['granted']) {
            if ($access['needsSignIn']) {
                return RosieHttpResponse::json(['ok' => false, 'error' => 'sign_in_required'], 401);
            }
            return RosieHttpResponse::json([
                'ok' => false,
                'error' => 'payment_required',
                'paymentUrl' => $access['paymentUrl'],
            ], 403);
        }

        $key = $book['storageKey'];
        $path = str_starts_with($key, 'storage/') ? (storage_root() . '/' . substr($key, 8)) : object_full_path($key);
        // پشتیبانی اگر کلید از نوع public بوده باشد یا به صورت نسبی ذخیره شده باشد
        if ($path === null) return empty_404_response();

        $ext = strtolower(pathinfo($key, PATHINFO_EXTENSION));
        $rule = library_rule($ext);
        $mime = $rule ? $rule['mime'] : (string)($book['mime'] ?? 'application/octet-stream');
        if ($ext === 'txt') $mime = 'text/plain; charset=utf-8';

        $inline = isset($query['view']) || isset($_GET['view']) ? (string)($query['view'] ?? $_GET['view']) === '1' : false;
        $r = stream_file_response($path, $mime, 200, [], false);
        $r->withHeader('Content-Disposition', book_content_disposition($book + ['ext' => $ext], $inline))
          ->withHeader('Cache-Control', 'private, no-store')
          ->withHeader('Content-Security-Policy', 'sandbox');
        return $r;
    }

    // ── پخش ویدیوهای دوره با بررسی دسترسی و پشتیبانی Range ──
    if (preg_match('#^/academy/videos/([^/]+)$#', $subPath, $m) && $method === 'GET') {
        $id = rawurldecode($m[1]);
        if (!preg_match('/^[A-Za-z0-9_-]{1,100}$/', $id)) return empty_404_response();

        $content = get_content();
        $course = null;
        $video = null;
        foreach (($content['education'] ?? []) as $e) {
            if (!is_array($e) || ($e['type'] ?? '') !== 'course' || !is_published_education($e)) continue;
            foreach (($e['videoFiles'] ?? []) as $v) {
                if (is_array($v) && ($v['id'] ?? null) === $id) {
                    $course = $e;
                    $video = $v;
                    break 2;
                }
            }
        }
        if (!$course || !$video) return empty_404_response();

        $session = get_session();
        $linkedLesson = null;
        foreach (($course['lessonList'] ?? []) as $lesson) {
            if (is_array($lesson) && isset($lesson['id'], $video['lessonId']) && $lesson['id'] === $video['lessonId']) {
                $linkedLesson = $lesson;
                break;
            }
        }
        $isPublicPreview = (($video['free'] ?? false) === true) || (is_array($linkedLesson) && (($linkedLesson['free'] ?? false) === true));
        $canAccess = $isPublicPreview || is_free_price($course['price'] ?? null) || has_granted_reservation(get_all_reservations(), (string)$course['slug'], $session);
        if (!$canAccess) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'access_denied'], 403);
        }

        $key = (string)($video['storageKey'] ?? '');
        if (preg_match('/^private\/academy\/videos\/(cv_[a-f0-9]{32})\.(mp4|webm)$/', $key, $km) && $km[1] === $id) {
            $path = object_full_path($key);
            $mime = $km[2] === 'mp4' ? 'video/mp4' : 'video/webm';
            if ($path === null || !is_file($path)) return empty_404_response();
            return stream_file_response($path, $mime, 200, [
                'Content-Disposition' => 'inline',
                'Cache-Control' => 'private, no-store',
                'Cross-Origin-Resource-Policy' => 'same-origin',
            ], true);
        }

        // رکوردهای عمومی قدیمی فقط اگر آزاد باشند از media پخش می‌شوند.
        $vurl = (string)($video['url'] ?? '');
        if (preg_match('/\/api\/media\/([a-f0-9]{32}\.(?:mp4|webm))(?:$|\?)/', $vurl, $pm)) {
            $path = object_full_path('public/media/' . $pm[1]);
            $mime = str_ends_with($pm[1], '.webm') ? 'video/webm' : 'video/mp4';
            if ($path === null || !is_file($path)) return empty_404_response();
            return stream_file_response($path, $mime, 200, [
                'Content-Disposition' => 'inline',
                'Cache-Control' => 'private, no-store',
                'Cross-Origin-Resource-Policy' => 'same-origin',
            ], true);
        }
        return RosieHttpResponse::json(['ok' => false, 'error' => 'video_requires_private_reupload'], 409);
    }

    // ── فایل‌های رسانه‌ای عمومی (عکس‌های آپلودشده و فیلم‌های بنر/هیرو عمومی) ──
    if (preg_match('#^/media/([^/]+)$#', $subPath, $m) && $method === 'GET') {
        $id = $m[1];
        if (!preg_match('/^[a-f0-9]{32}\.(?:jpg|png|webp|avif|mp4|webm)$/', $id)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'not_found'], 404);
        }
        $mimeMap = [
            'jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'avif' => 'image/avif',
            'mp4' => 'video/mp4', 'webm' => 'video/webm',
        ];
        $ext = pathinfo($id, PATHINFO_EXTENSION);
        $mime = $mimeMap[$ext] ?? 'application/octet-stream';
        $path = object_full_path('public/media/' . $id);
        if ($path === null || !is_file($path)) {
            return RosieHttpResponse::json(['ok' => false, 'error' => 'media_not_found'], 404);
        }
        $r = stream_file_response($path, $mime, 200, [
            'Content-Disposition' => 'inline; filename="' . $id . '"',
            'Cross-Origin-Resource-Policy' => 'same-origin',
        ], true);
        $r->withHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return $r;
    }

    return null;
}

/* ── robots.txt و sitemap.xml پویا از اسلاگ‌های همان دیتابیس ── */
function handle_seo_files(string $path): ?RosieHttpResponse
{
    $content = get_content();
    $scheme = is_https_request() ? 'https' : 'http';
    $host = trim(explode(',', (string)($_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost'))[0]);
    $origin = $scheme . '://' . $host;

    if ($path === '/robots.txt') {
        $body = "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nDisallow: /login\nDisallow: /signup\n\nSitemap: {$origin}/sitemap.xml\nHost: {$origin}\n";
        $r = new RosieHttpResponse();
        $r->status = 200;
        $r->body = $body;
        $r->withHeader('Content-Type', 'text/plain; charset=utf-8')->withHeader('Cache-Control', 'public, max-age=3600');
        return $r;
    }

    if ($path === '/sitemap.xml') {
        $urls = ['/', '/portfolio', '/academy', '/start', '/login', '/signup'];
        foreach (($content['portfolios'] ?? []) as $p) {
            if (!is_array($p) || empty($p['slug'])) continue;
            if (!empty($p['draftStatus']) && $p['draftStatus'] !== 'published') continue;
            $urls[] = '/portfolio/' . $p['slug'];
        }
        $cats = [];
        foreach (($content['categories'] ?? []) as $c) {
            if (is_array($c) && !empty($c['slug'])) $cats[$c['slug']] = $c['id'];
        }
        foreach ($cats as $slug => $id) {
            $urls[] = '/portfolio/category/' . $slug;
            $urls[] = '/academy/category/' . $slug;
        }
        foreach (($content['education'] ?? []) as $e) {
            if (!is_array($e) || empty($e['slug']) || !is_published_education($e)) continue;
            $urls[] = '/academy/' . $e['slug'];
        }
        $urls = array_values(array_unique($urls));
        $xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
        foreach ($urls as $u) {
            $loc = htmlspecialchars($origin . $u, ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $xml .= "  <url><loc>{$loc}</loc></url>\n";
        }
        $xml .= "</urlset>\n";
        $r = new RosieHttpResponse();
        $r->status = 200;
        $r->body = $xml;
        $r->withHeader('Content-Type', 'application/xml; charset=utf-8')->withHeader('Cache-Control', 'public, max-age=1800');
        return $r;
    }

    return null;
}
