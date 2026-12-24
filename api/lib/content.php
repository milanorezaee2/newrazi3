<?php
declare(strict_types=1);

require_once __DIR__ . '/core.php';
require_once __DIR__ . '/relations.php';

function seed_defaults_bundle(): array
{
    static $bundle = null;
    if ($bundle !== null) return $bundle;
    $file = dirname(__DIR__) . '/seed/site-defaults.json';
    $decoded = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
    $bundle = is_array($decoded) ? $decoded : ['seedContent' => [], 'defaultContact' => [], 'defaultPages' => []];
    return $bundle;
}

function resolve_contact_like_next($saved): array
{
    $def = seed_defaults_bundle()['defaultContact'];
    if (!is_array($def) || !isset($def['channels'])) return is_array($saved) ? $saved : [];
    if (!is_array($saved) || !isset($saved['channels']) || !is_array($saved['channels'])) return $def;

    $savedById = [];
    foreach ($saved['channels'] as $ch) {
        if (is_array($ch) && isset($ch['id'])) $savedById[(string)$ch['id']] = $ch;
    }
    $keepOrder = (int)($saved['version'] ?? 1) >= (int)($def['version'] ?? 1);
    $defIds = [];
    $channels = [];
    foreach ($def['channels'] as $ch) {
        $id = (string)($ch['id'] ?? '');
        $defIds[$id] = true;
        if (isset($savedById[$id])) {
            $merged = array_merge($ch, $savedById[$id]);
            if (!$keepOrder) $merged['order'] = $ch['order'] ?? 0;
            $channels[] = $merged;
        } else {
            $channels[] = $ch;
        }
    }
    foreach ($saved['channels'] as $ch) {
        if (is_array($ch) && !isset($defIds[(string)($ch['id'] ?? '')])) $channels[] = $ch;
    }
    usort($channels, fn($a, $b) => ((int)($a['order'] ?? 0)) <=> ((int)($b['order'] ?? 0)));

    $out = array_merge($def, $saved);
    $out['version'] = $def['version'] ?? ($saved['version'] ?? 1);
    $out['channels'] = $channels;
    $out['socials'] = array_merge(is_array($def['socials'] ?? null) ? $def['socials'] : [], is_array($saved['socials'] ?? null) ? $saved['socials'] : []);
    if (empty($out['dockTitle'])) $out['dockTitle'] = $def['dockTitle'] ?? '';
    return $out;
}

/**
 * معادل prepareContent در store.ts قبلی: پیش‌فرض‌های seed در زیر محتوای ذخیره‌شده قرار می‌گیرند
 * و فیلدهای اختیاری اصلاً undefined نمی‌شوند (بنابراین همهٔ ۱۰ تب پنل بدون خطا کار می‌کنند).
 */
function normalize_stored_content($stored): array
{
    $bundle = seed_defaults_bundle();
    $seed = is_array($bundle['seedContent'] ?? null) ? $bundle['seedContent'] : [];
    $stored = is_array($stored) ? $stored : [];
    $site = array_merge($seed, $stored);

    if (!is_array($site['productFamilies'] ?? null)) $site['productFamilies'] = $seed['productFamilies'] ?? [];
    if (!is_array($site['testimonials'] ?? null)) $site['testimonials'] = [];
    if (!is_array($site['banners'] ?? null)) $site['banners'] = [];
    if (!is_array($site['categories'] ?? null)) $site['categories'] = [];
    if (!is_array($site['education'] ?? null)) $site['education'] = [];
    if (!is_array($site['portfolios'] ?? null)) $site['portfolios'] = [];
    if (!is_array($site['artists'] ?? null)) $site['artists'] = [];
    if (!is_array($site['patterns'] ?? null)) $site['patterns'] = [];
    if (!is_array($site['products'] ?? null)) $site['products'] = [];
    if (!is_array($site['spaces'] ?? null)) $site['spaces'] = [];
    if (!is_array($site['stories'] ?? null)) $site['stories'] = [];
    if (!is_array($site['collections'] ?? null)) $site['collections'] = [];
    if (!is_array($site['homeSections'] ?? null)) $site['homeSections'] = [];
    if (!is_array($site['announcementBars'] ?? null)) $site['announcementBars'] = [];
    if (!is_array($site['seo'] ?? null)) $site['seo'] = [];
    if (!is_array($site['hero'] ?? null)) $site['hero'] = [];
    $site['contact'] = resolve_contact_like_next($site['contact'] ?? null);
    return $site;
}

function get_content_with_etag(): array
{
    $stmt = db()->prepare('SELECT state_json, etag FROM rozie_state WHERE state_key = ?');
    $stmt->execute(['content']);
    $row = $stmt->fetch();
    if ($row) {
        $data = json_decode((string)$row['state_json'], true);
        if (is_array($data)) {
            // فرمت محفظهٔ قبلی { etag, data } نیز اگر روزی در دیتابیس قرار گرفت به‌خوبی باز می‌شود.
            if (isset($data['data']) && is_array($data['data']) && count(array_diff(['productFamilies', 'categories'], array_keys($data))) === count(['productFamilies', 'categories'])) {
                $innerEtag = is_string($data['etag'] ?? null) ? $data['etag'] : (string)$row['etag'];
                return [normalize_stored_content($data['data']), $innerEtag];
            }
            return [normalize_stored_content($data), (string)$row['etag']];
        }
    }
    [$seed] = read_seed_source();
    return [normalize_stored_content($seed), substr(sha1(json_encode($seed)), 0, 16)];
}

function get_content(): array
{
    return get_content_with_etag()[0];
}

function read_seed_source(): array
{
    $seedFile = dirname(__DIR__) . '/seed/content.json';
    $raw = is_file($seedFile) ? json_decode((string)file_get_contents($seedFile), true) : null;
    if (is_array($raw)) {
        $data = is_array($raw['data'] ?? null) ? $raw['data'] : $raw;
        $etag = is_string($raw['etag'] ?? null) ? $raw['etag'] : '';
        return [$data, $etag];
    }
    return [[], ''];
}

function seed_content_array(): array
{
    [$data] = read_seed_source();
    return normalize_stored_content($data);
}

function save_content_cas(array $newContent, string $expectedEtag): string
{
    $encoded = json_encode($newContent, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) {
        throw new RuntimeException('encode_failed');
    }
    $newEtag = substr(sha1($encoded), 0, 16);
    $stmt = db()->prepare('UPDATE rozie_state SET state_json = ?, etag = ?, updated_at = ? WHERE state_key = ? AND etag = ?');
    $stmt->execute([$encoded, $newEtag, now_iso(), 'content', $expectedEtag]);
    if ($stmt->rowCount() !== 1) {
        throw new RuntimeException('etag_conflict');
    }
    return $newEtag;
}

function is_public_artist(array $artist): bool
{
    if (!empty($artist['status'])) return $artist['status'] === 'approved';
    return empty($artist['userId']);
}

/**
 * Public artist allow-list. In particular, inquiries, signup contact fields,
 * account ids and accounting/subscription data stay in the admin document.
 */
function public_artist(array $artist): array
{
    $fields = [
        'id', 'slug', 'name', 'profession', 'bio', 'avatar', 'cover', 'location',
        'social', 'featured', 'tags', 'followers', 'rating', 'reviewsCount',
        'acceptsCommissions', 'commissionNotice',
    ];
    $safe = [];
    foreach ($fields as $field) {
        if (array_key_exists($field, $artist)) $safe[$field] = $artist[$field];
    }
    if (isset($artist['services']) && is_array($artist['services'])) {
        $safe['services'] = array_values(array_filter($artist['services'], function ($service) {
            return is_array($service) && ($service['active'] ?? true) !== false;
        }));
    }
    return $safe;
}

function public_site_content(array $site): array
{
    $publicArtists = array_values(array_filter(is_array($site['artists'] ?? null) ? $site['artists'] : [], 'is_public_artist'));
    $publicArtistIds = [];
    foreach ($publicArtists as $a) {
        if (isset($a['id'])) $publicArtistIds[(string)$a['id']] = true;
    }
    $isAvailable = function ($artistId) use ($publicArtistIds): bool {
        if ($artistId === null || $artistId === '') return true;
        return is_string($artistId) && isset($publicArtistIds[$artistId]);
    };

    $patterns = [];
    foreach (is_array($site['patterns'] ?? null) ? $site['patterns'] : [] as $p) {
        if (!is_array($p)) continue;
        $pStatus = $p['status'] ?? 'published';
        if ($isAvailable($p['artistId'] ?? null) && $pStatus === 'published') $patterns[] = $p;
    }

    $site['artists'] = array_map('public_artist', $publicArtists);
    $site['patterns'] = $patterns;
    $site['products'] = array_values(array_filter(is_array($site['products'] ?? null) ? $site['products'] : [], fn($x) => is_array($x) && $isAvailable($x['artistId'] ?? null)));
    $site['portfolios'] = array_values(array_filter(is_array($site['portfolios'] ?? null) ? $site['portfolios'] : [], fn($x) => is_array($x) && $isAvailable($x['artistId'] ?? null)));
    $site['education'] = array_values(array_filter(is_array($site['education'] ?? null) ? $site['education'] : [], fn($x) => is_array($x) && $isAvailable($x['authorId'] ?? null)));
    $site['stories'] = array_values(array_filter(is_array($site['stories'] ?? null) ? $site['stories'] : [], fn($x) => is_array($x) && $isAvailable($x['artistId'] ?? null)));

    // Financial and gateway settings are server-side enrollment/marketplace
    // configuration, not public page content.
    unset($site['financialConfig'], $site['payment']);

    // در نسخهٔ عمومی لینک پخش هر ویدیو آدرس داخلی محافظت‌شده است، و مسیر دیسک خصوصی هرگز به مرورگر نمی‌رسد.
    $site['education'] = array_map(function ($e) {
        if (!is_array($e)) return $e;
        if (isset($e['videoFiles']) && is_array($e['videoFiles'])) {
            $e['videoFiles'] = array_values(array_map(function ($v) {
                if (!is_array($v)) return $v;
                unset($v['storageKey']);
                if (isset($v['id'])) $v['url'] = '/api/academy/videos/' . rawurlencode((string)$v['id']);
                return $v;
            }, $e['videoFiles']));
        }
        return $e;
    }, $site['education']);

    // برای قفسهٔ کتاب: مدل سمت کلاینت فقط وجودِ storageKey را برای نمایش کتاب می‌سنجد و آن را قبل از رندر حذف می‌کند.
    // مقدار نشانگر غیرمسیر می‌گذاریم تا مسیر واقعی فایل خصوصی هرگز در پاسخ عمومی قرار نگیرد.
    if (isset($site['library']) && is_array($site['library'])) {
        $site['library'] = array_values(array_map(function ($b) {
            if (!is_array($b)) return $b;
            $b['storageKey'] = 'server-protected';
            return $b;
        }, array_filter($site['library'], 'is_array')));
    }
    return $site;
}

/**
 * لیست رزروها برای مدل‌های عمومی صفحه:
 * فقط شمارش‌ها (ظرفیت، تعداد ثبت‌نام، تعداد هنرجو) و دسترسی خودِ کاربر جاری حفظ می‌شود.
 * ایمیل دیگران هرگز به مرورگر ارسال نمی‌شود.
 */
function public_model_reservations(array $allReservations, ?array $session): array
{
    $out = [];
    $sessionEmail = $session ? strtolower(trim((string)$session['email'])) : '';
    $sessionId = $session ? (string)$session['id'] : '';
    foreach ($allReservations as $r) {
        $email = strtolower(trim((string)($r['email'] ?? '')));
        $own = false;
        if ($session) {
            if ($sessionId !== '' && !empty($r['userId']) && (string)$r['userId'] === $sessionId) $own = true;
            if ($sessionEmail !== '' && $email === $sessionEmail) $own = true;
        }
        if ($own) {
            $item = [
                'id' => (string)$r['id'],
                'eventSlug' => (string)$r['eventSlug'],
                'eventType' => (string)$r['eventType'],
                'status' => (string)$r['status'],
                'accessGranted' => !empty($r['accessGranted']),
                'paymentRequired' => !empty($r['paymentRequired']),
                'email' => $sessionEmail !== '' ? $sessionEmail : $email,
            ];
            if (!empty($r['userId'])) $item['userId'] = (string)$r['userId'];
            $out[] = $item;
        } else {
            $out[] = [
                'id' => '',
                'eventSlug' => (string)$r['eventSlug'],
                'eventType' => (string)$r['eventType'],
                'status' => (string)$r['status'],
                'accessGranted' => false,
                'paymentRequired' => !empty($r['paymentRequired']),
                'email' => 'anon:' . substr(sha1('rosie-email|' . $email), 0, 20),
            ];
        }
    }
    return $out;
}
