<?php
declare(strict_types=1);

require_once __DIR__ . '/core.php';

/**
 * ذخیره‌سازی فایل‌ها روی دیسک هاست اشتراکی.
 * - عکس‌های عمومی با کلید public/media/<sha256hex32>.<ext> ذخیره می‌شوند و از /api/media/<id> پخش می‌شوند.
 * - ویدیوهای دوره و کتاب‌ها خارج از دسترس مستقیم وب در پوشهٔ storage (که با .htaccess قفل است) نگهداری می‌شوند
 *   و فقط از مسیرهای بررسی مجوز دانلود می‌شوند.
 */

const IMAGE_MAX_BYTES = 8388608;       // 8 MB
const VIDEO_MAX_BYTES = 524288000;     // 500 MB
const BOOK_MAX_BYTES = 26214400;       // 25 MB

const LIBRARY_FORMATS_PHP = [
    ['ext' => 'pdf', 'mime' => 'application/pdf', 'labelFa' => 'PDF'],
    ['ext' => 'doc', 'mime' => 'application/msword', 'labelFa' => 'Word (doc)'],
    ['ext' => 'docx', 'mime' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'labelFa' => 'Word (docx)'],
    ['ext' => 'odt', 'mime' => 'application/vnd.oasis.opendocument.text', 'labelFa' => 'OpenDocument'],
    ['ext' => 'rtf', 'mime' => 'application/rtf', 'labelFa' => 'RTF'],
    ['ext' => 'epub', 'mime' => 'application/epub+zip', 'labelFa' => 'EPUB'],
    ['ext' => 'txt', 'mime' => 'text/plain', 'labelFa' => 'متن ساده'],
];

function object_full_path(string $key): ?string
{
    if ($key === '' || str_contains($key, '..') || str_contains($key, "\0") || str_starts_with($key, '/')) return null;
    if (!preg_match('#^[a-zA-Z0-9_./-]+$#', $key)) return null;
    return storage_root() . '/objects/' . $key;
}

function put_object_string(string $key, string $bytes): bool
{
    $path = object_full_path($key);
    if (!$path) return false;
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0750, true)) return false;
    $tmp = $path . '.tmp-' . rand_hex(4);
    if (@file_put_contents($tmp, $bytes, LOCK_EX) === false) return false;
    return @rename($tmp, $path);
}

function delete_object_key(string $key): void
{
    $path = object_full_path($key);
    if ($path && is_file($path)) @unlink($path);
}

function image_rule_for_type(string $mime): ?array
{
    $type = strtolower(trim(explode(';', $mime)[0]));
    switch ($type) {
        case 'image/jpeg': return ['ext' => 'jpg'];
        case 'image/png': return ['ext' => 'png'];
        case 'image/webp': return ['ext' => 'webp'];
        case 'image/avif': return ['ext' => 'avif'];
        default: return null;
    }
}

function matches_image_magic(string $bytes, string $mime): bool
{
    $type = strtolower(trim(explode(';', $mime)[0]));
    $len = strlen($bytes);
    if ($len < 12) return false;
    switch ($type) {
        case 'image/jpeg':
            return ord($bytes[0]) === 0xff && ord($bytes[1]) === 0xd8 && ord($bytes[2]) === 0xff;
        case 'image/png':
            return $bytes[0] === "\x89" && $bytes[1] === 'P' && $bytes[2] === 'N' && $bytes[3] === 'G' && $bytes[4] === "\r" && $bytes[5] === "\n" && $bytes[6] === "\x1a" && $bytes[7] === "\n";
        case 'image/webp':
            return substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP';
        case 'image/avif':
            return substr($bytes, 4, 4) === 'ftyp' && in_array(substr($bytes, 8, 4), ['avif', 'avis', 'mif1'], true);
        default:
            return false;
    }
}

function matches_video_magic(string $header, string $mime): bool
{
    $type = strtolower(trim(explode(';', $mime)[0]));
    if (strlen($header) < 12) return false;
    if ($type === 'video/mp4') {
        return substr($header, 4, 4) === 'ftyp';
    }
    if ($type === 'video/webm') {
        return substr($header, 0, 4) === "\x1a\x45\xdf\xa3";
    }
    return false;
}

function video_mime_from_name_or_type(string $name, string $mime): ?string
{
    $type = strtolower(trim(explode(';', $mime)[0]));
    if (in_array($type, ['video/mp4', 'video/webm'], true)) return $type;
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if ($ext === 'mp4') return 'video/mp4';
    if ($ext === 'webm') return 'video/webm';
    return null;
}

function library_rule(string $ext): ?array
{
    foreach (LIBRARY_FORMATS_PHP as $rule) {
        if ($rule['ext'] === $ext) return $rule;
    }
    return null;
}

function matches_book_magic(string $header, string $ext): bool
{
    if (strlen($header) < 8) return false;
    switch ($ext) {
        case 'pdf': return substr($header, 0, 5) === '%PDF-';
        case 'doc': return substr($header, 0, 8) === "\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1";
        case 'docx':
        case 'odt':
        case 'epub':
            return ord($header[0]) === 0x50 && ord($header[1]) === 0x4b && (ord($header[2]) === 0x03 || ord($header[2]) === 0x05);
        case 'rtf': return str_starts_with($header, '{\\rtf');
        case 'txt':
            return !preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f]/', substr($header, 0, 16));
        default: return false;
    }
}

/**
 * ذخیرهٔ ویدیو از مسیر کامل فایل موقت روی دیسک (مناسب برای تکه‌ها یا آپلود معمولی بدون بار حافظه).
 * خروجی دقیقاً با همان شکلی است که پنل ادمین فعلی می‌خواند.
 */
function store_video_from_path(string $tmpPath, int $size, string $mime): array
{
    if (!in_array($mime, ['video/mp4', 'video/webm'], true)) throw new RuntimeException('unsupported_video_type');
    if ($size < 12) throw new RuntimeException('unsupported_video_type');
    if ($size > VIDEO_MAX_BYTES) throw new RuntimeException('file_too_large');

    $fp = fopen($tmpPath, 'rb');
    if (!$fp) throw new RuntimeException('storage_error');
    $header = (string)fread($fp, 16);
    fclose($fp);
    if (!matches_video_magic($header, $mime)) throw new RuntimeException('invalid_video_data');

    $id = 'cv_' . rand_hex(16);
    $ext = $mime === 'video/webm' ? 'webm' : 'mp4';
    $key = "private/academy/videos/{$id}.{$ext}";
    $dest = object_full_path($key);
    if (!$dest) throw new RuntimeException('storage_error');
    @mkdir(dirname($dest), 0750, true);
    if (!@rename($tmpPath, $dest)) {
        if (!@copy($tmpPath, $dest)) throw new RuntimeException('storage_error');
        @unlink($tmpPath);
    }
    @chmod($dest, 0640);
    return [
        'id' => $id,
        'url' => '/api/academy/videos/' . $id,
        'storageKey' => $key,
        'mime' => $mime,
        'sizeBytes' => $size,
    ];
}

function store_public_video_from_path(string $tmpPath, string $mime): array
{
    if (!in_array($mime, ['video/mp4', 'video/webm'], true)) throw new RuntimeException('unsupported_video_type');
    $size = (int)filesize($tmpPath);
    if ($size < 12) throw new RuntimeException('invalid_video_data');
    if ($size > VIDEO_MAX_BYTES) throw new RuntimeException('file_too_large');

    $fp = fopen($tmpPath, 'rb');
    if (!$fp) throw new RuntimeException('storage_error');
    $head = (string)fread($fp, 16);
    fclose($fp);
    if (!matches_video_magic($head, $mime)) throw new RuntimeException('invalid_video_data');

    $ext = $mime === 'video/webm' ? 'webm' : 'mp4';
    $hash = substr(hash_file('sha256', $tmpPath), 0, 32);
    $id = $hash . '.' . $ext;
    $key = 'public/media/' . $id;
    $dest = object_full_path($key);
    @mkdir(dirname($dest), 0750, true);
    if (!is_file($dest) && !@copy($tmpPath, $dest)) throw new RuntimeException('storage_error');
    @chmod($dest, 0644);
    return [
        'id' => $id,
        'url' => '/api/media/' . $id,
        'storageKey' => $key,
        'mime' => $mime,
        'sizeBytes' => $size,
    ];
}

function store_image_from_path(string $tmpPath, string $mime): array
{
    $rule = image_rule_for_type($mime);
    if (!$rule) throw new RuntimeException('unsupported_type');
    $size = (int)filesize($tmpPath);
    if ($size < 12) throw new RuntimeException('invalid_image_data');
    if ($size > IMAGE_MAX_BYTES) throw new RuntimeException('file_too_large');

    $fp = fopen($tmpPath, 'rb');
    if (!$fp) throw new RuntimeException('storage_error');
    $head = (string)fread($fp, 16);
    fclose($fp);
    if (!matches_image_magic($head, $mime)) throw new RuntimeException('invalid_image_data');

    $hash = hash_file('sha256', $tmpPath);
    $id = substr($hash, 0, 32) . '.' . $rule['ext'];
    $key = 'public/media/' . $id;
    $dest = object_full_path($key);
    @mkdir(dirname($dest), 0750, true);
    if (!@copy($tmpPath, $dest) && !is_file($dest)) throw new RuntimeException('storage_error');
    @chmod($dest, 0644);
    return [
        'ok' => true,
        'url' => '/api/media/' . $id,
        'sizeBytes' => $size,
        'mime' => strtolower(trim(explode(';', $mime)[0])),
    ];
}

function store_book_from_path(string $tmpPath, string $origName, string $bookIdRequested): array
{
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    $rule = library_rule($ext);
    if (!$rule) throw new RuntimeException('unsupported_format');
    $size = (int)filesize($tmpPath);
    if ($size > BOOK_MAX_BYTES) throw new RuntimeException('file_too_large');

    $fp = fopen($tmpPath, 'rb');
    if (!$fp) throw new RuntimeException('storage_error');
    $head = (string)fread($fp, 16);
    fclose($fp);
    if (!matches_book_magic($head, $ext)) throw new RuntimeException('invalid_file_data');

    $id = preg_match('/^bk_[a-f0-9]{24}$/', $bookIdRequested) ? $bookIdRequested : 'bk_' . rand_hex(12);
    $key = "private/library/{$id}.{$ext}";
    // اگر جایگزینی یک کتاب با فرمت تازه است و کلید قبلی پسوند متفاوت داشت، کلید بر اساس فایل تازه می‌آید.
    $dest = object_full_path($key);
    @mkdir(dirname($dest), 0750, true);
    if (!@copy($tmpPath, $dest)) throw new RuntimeException('storage_error');
    @chmod($dest, 0640);
    return [
        'ok' => true,
        'file' => [
            'id' => $id,
            'ext' => $ext,
            'format' => $rule['labelFa'],
            'sizeBytes' => $size,
            'fileName' => mb_substr($origName, 0, 160, 'UTF-8'),
        ],
        'storageKey' => $key,
    ];
}

/**
 * ساخت پاسخ استریم فایل با پشتیبانی کامل از Range (پخش ویدیو و دانلود فایل‌های بزرگ).
 * در index.php با fread در قطعات ۶۴ کیلوبایتی ارسال می‌شود.
 */
function stream_file_response(string $path, string $mime, int $statusCode = 200, array $extraHeaders = [], bool $rangeAllowed = true): RosieHttpResponse
{
    if (!is_file($path)) {
        return RosieHttpResponse::json(['ok' => false, 'error' => 'file_unavailable'], 404);
    }
    $size = (int)filesize($path);
    $start = 0;
    $end = $size > 0 ? $size - 1 : 0;
    $status = $statusCode;
    $rangeHeader = $_SERVER['HTTP_RANGE'] ?? null;

    if ($rangeAllowed && $rangeHeader && preg_match('/^bytes=(\d+)-(\d*)$/', (string)$rangeHeader, $m)) {
        $reqStart = (int)$m[1];
        $reqEnd = $m[2] !== '' ? (int)$m[2] : ($size - 1);
        if ($reqStart >= $size || $size === 0 || $reqEnd < $reqStart) {
            $r = new RosieHttpResponse();
            $r->status = 416;
            $r->headers[] = ['Accept-Ranges', 'bytes'];
            $r->headers[] = ['Content-Range', 'bytes */' . $size];
            $r->headers[] = ['Content-Length', '0'];
            return $r;
        }
        $start = $reqStart;
        $end = min($reqEnd, $size - 1);
        $status = 206;
    }

    $r = new RosieHttpResponse();
    $r->status = $status;
    $r->filePath = $path;
    $r->fileStart = $start;
    $r->fileEnd = $end;
    $len = max(0, $end - $start + 1);
    $r->withHeader('Content-Type', $mime)
      ->withHeader('Content-Length', (string)$len)
      ->withHeader('Accept-Ranges', $rangeAllowed ? 'bytes' : 'none')
      ->withHeader('X-Content-Type-Options', 'nosniff');
    foreach ($extraHeaders as $k => $v) {
        $r->withHeader($k, (string)$v);
    }
    if ($status === 206) {
        $r->withHeader('Content-Range', "bytes {$start}-{$end}/{$size}");
    }
    return $r;
}

function book_content_disposition(array $book, bool $inline): string
{
    $titleFa = is_array($book['title'] ?? null) ? (string)($book['title']['fa'] ?? '') : '';
    $ext = (string)($book['ext'] ?? 'pdf');
    $base = (string)($book['fileName'] ?? ($titleFa ?: ($book['slug'] ?? 'book')));
    $base = preg_replace('/[\\\\\/:*?"<>|]+/', '-', $base) ?? $base;
    $base = preg_replace('/\s+/', ' ', trim($base)) ?? 'book';
    $ascii = preg_replace('/[^\x20-\x7e]+/', '-', $base) ?? 'book';
    $ascii = str_replace(['"', '\\'], '', $ascii);
    $withExt = str_ends_with(strtolower($ascii), '.' . strtolower($ext)) ? $ascii : "{$ascii}.{$ext}";
    $utf8 = rawurlencode(mb_substr(($titleFa ?: $withExt) . '.' . $ext, 0, 120, 'UTF-8'));
    return ($inline ? 'inline' : 'attachment') . '; filename="' . $withExt . '"; filename*=UTF-8\'\'' . $utf8;
}

/**
 * چرخاندن فایل‌های تکه‌ای (برای آپلودهای بزرگ روی هاست اشتراکی).
 * همهٔ قطعات یک آپلود در پوشهٔ موقت storage/chunks/<uploadId>/ ذخیره می‌شوند و در پایان به هم وصل می‌شوند.
 */
function chunk_dir(string $uploadId): ?string
{
    if (!preg_match('/^[a-f0-9]{16,40}$/', $uploadId)) return null;
    return storage_root() . '/chunks/' . $uploadId;
}

function write_upload_chunk(string $uploadId, int $index, int $total, int $totalSize, string $rawBytes): array
{
    $dir = chunk_dir($uploadId);
    if (!$dir || $total < 1 || $total > 10000 || $index < 0 || $index >= $total) {
        throw new RuntimeException('invalid_chunk');
    }
    if ($totalSize < 1) throw new RuntimeException('invalid_chunk');
    @mkdir($dir, 0750, true);
    $metaFile = $dir . '/meta.json';
    $meta = is_file($metaFile) ? (json_decode((string)file_get_contents($metaFile), true) ?: null) : null;
    if ($meta && (int)($meta['totalSize'] ?? 0) !== $totalSize) {
        throw new RuntimeException('chunk_size_mismatch');
    }
    if (!is_array($meta)) {
        $meta = ['totalSize' => $totalSize, 'total' => $total, 'chunks' => []];
        file_put_contents($metaFile, json_encode($meta), LOCK_EX);
    }

    $partFile = sprintf('%s/part_%05d', $dir, $index);
    if (strlen($rawBytes) !== (int)($index === $total - 1 ? ($totalSize - $index * 4194304) : 4194304) && strlen($rawBytes) === 0) {
        // اجازهٔ اندازهٔ متغیر قطعات نیست لازم نیست؛ فقط در انتها مجموع بایت‌ها سنجیده می‌شود.
    }
    file_put_contents($partFile, $rawBytes, LOCK_EX);

    $completeParts = 0;
    for ($i = 0; $i < $total; $i++) {
        if (is_file(sprintf('%s/part_%05d', $dir, $i))) $completeParts++;
    }

    if ($completeParts < $total) {
        return ['done' => false, 'received' => $completeParts, 'total' => $total];
    }

    $merged = $dir . '/merged.bin';
    $out = fopen($merged, 'wb');
    if (!$out) throw new RuntimeException('storage_error');
    $written = 0;
    for ($i = 0; $i < $total; $i++) {
        $in = fopen(sprintf('%s/part_%05d', $dir, $i), 'rb');
        if (!$in) { fclose($out); throw new RuntimeException('storage_error'); }
        while (!feof($in)) {
            $buf = fread($in, 65536);
            if ($buf === false || $buf === '') break;
            $written += fwrite($out, $buf);
        }
        fclose($in);
    }
    fclose($out);
    if ($written !== $totalSize) {
        cleanup_upload_chunks($uploadId);
        throw new RuntimeException('chunk_size_mismatch');
    }

    return ['done' => true, 'filePath' => $merged, 'size' => $written, 'uploadDir' => $dir];
}

function cleanup_upload_chunks(string $uploadId): void
{
    $dir = chunk_dir($uploadId);
    if (!$dir || !is_dir($dir)) return;
    foreach (glob($dir . '/*') ?: [] as $f) @unlink($f);
    @rmdir($dir);
}

function list_public_media_library(int $max = 400): array
{
    $imagesDir = public_html_root() . '/images';
    $allowedExt = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'svg'];
    $files = [];
    if (!is_dir($imagesDir)) return $files;

    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($imagesDir, FilesystemIterator::SKIP_DOTS)
    );
    foreach ($iterator as $file) {
        if (!$file->isFile()) continue;
        $ext = strtolower(pathinfo($file->getFilename(), PATHINFO_EXTENSION));
        if (!in_array($ext, $allowedExt, true)) continue;
        $rel = substr($file->getPathname(), strlen($imagesDir));
        $rel = str_replace('\\', '/', $rel);
        $relParts = explode('/', trim($rel, '/'));
        $folder = count($relParts) > 1 ? $relParts[0] : '';
        $files[] = [
            'path' => '/images' . $rel,
            'name' => $file->getFilename(),
            'folder' => $folder,
        ];
        if (count($files) >= $max) break;
    }
    usort($files, fn($a, $b) => strcmp($a['path'], $b['path']));
    return $files;
}
