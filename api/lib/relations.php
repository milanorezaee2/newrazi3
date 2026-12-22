<?php
declare(strict_types=1);

/**
 * اعتبارسنجی روابط بین مجموعه‌های سند محتوا — هماهنگ با قوانین قبلی پنل ادمین
 * تا پیام‌های خطای دقیقاً همان پیام‌های آشنا در پنل باقی بمانند.
 */

function ids_set($items): array
{
    $out = [];
    if (!is_array($items)) return $out;
    foreach ($items as $item) {
        if (is_array($item) && isset($item['id']) && is_string($item['id']) && $item['id'] !== '') {
            $out[$item['id']] = true;
        }
    }
    return $out;
}

function validate_site_content_relations(array $site): array
{
    $issues = [];
    $categories = ids_set($site['categories'] ?? []);
    $portfolioCategoriesSet = [];
    foreach (array_keys($categories + ids_set($site['portfolioCategories'] ?? [])) as $id) {
        $portfolioCategoriesSet[$id] = true;
    }

    $spaces = ids_set($site['spaces'] ?? []);
    $artists = ids_set($site['artists'] ?? []);
    $patterns = ids_set($site['patterns'] ?? []);
    $products = ids_set($site['products'] ?? []);
    $productFamilies = ids_set($site['productFamilies'] ?? []);
    $familySlugs = [];
    $familyOrders = [];
    $familyIdsSeen = [];

    $families = is_array($site['productFamilies'] ?? null) ? $site['productFamilies'] : [];
    foreach ($families as $index => $family) {
        $family = is_array($family) ? $family : [];
        $id = isset($family['id']) && is_string($family['id']) ? trim($family['id']) : '';
        if ($id === '' || isset($familyIdsSeen[$id])) {
            $issues[] = ['path' => "productFamilies[{$index}].id", 'id' => $id, 'relation' => 'unique product family id'];
        } else {
            $familyIdsSeen[$id] = true;
        }

        $slug = isset($family['slug']) && is_string($family['slug']) ? $family['slug'] : '';
        if (!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug) || strlen($slug) > 80 || $slug === 'other' || isset($familySlugs[$slug])) {
            $issues[] = ['path' => "productFamilies[{$index}].slug", 'id' => $slug, 'relation' => 'unique lowercase product family slug'];
        } else {
            $familySlugs[$slug] = true;
        }

        foreach (['fa', 'en'] as $locale) {
            $name = $family['name'][$locale] ?? null;
            if (!is_string($name) || trim($name) === '' || mb_strlen($name, 'UTF-8') > 120) {
                $issues[] = ['path' => "productFamilies[{$index}].name.{$locale}", 'id' => '', 'relation' => 'product family name'];
            }
        }

        $order = $family['order'] ?? null;
        $isInt = is_int($order) || (is_float($order) && floor($order) == $order) || (is_string($order) && preg_match('/^\d+$/', $order));
        $orderVal = (int)$order;
        if (!$isInt || $orderVal < 1 || isset($familyOrders[$orderVal])) {
            $issues[] = ['path' => "productFamilies[{$index}].order", 'id' => $order === null ? '' : (string)$order, 'relation' => 'unique positive product family order'];
        } else {
            $familyOrders[$orderVal] = true;
        }
    }

    $reference = function ($path, $value, string $collection, array $available, bool $required = false) use (&$issues): void {
        if ($value === null || $value === '') {
            if ($required) $issues[] = ['path' => $path, 'id' => '', 'relation' => $collection];
            return;
        }
        if (!is_string($value) || !isset($available[$value])) {
            $id = is_scalar($value) ? (string)$value : '';
            $issues[] = ['path' => $path, 'id' => $id, 'relation' => $collection];
        }
    };

    $references = function ($path, $value, string $collection, array $available) use ($reference, &$issues): void {
        if (!is_array($value)) {
            $issues[] = ['path' => $path, 'id' => '', 'relation' => $collection . '[]'];
            return;
        }
        foreach (array_values($value) as $i => $id) {
            $reference("{$path}[{$i}]", $id, $collection, $available, true);
        }
    };

    foreach (is_array($site['patterns'] ?? null) ? $site['patterns'] : [] as $i => $p) {
        $p = is_array($p) ? $p : [];
        $reference("patterns[{$i}].categoryId", $p['categoryId'] ?? null, 'categories', $categories, true);
        $references("patterns[{$i}].spaceIds", $p['spaceIds'] ?? null, 'spaces', $spaces);
        $reference("patterns[{$i}].artistId", $p['artistId'] ?? null, 'artists', $artists);
    }

    foreach (is_array($site['products'] ?? null) ? $site['products'] : [] as $i => $p) {
        $p = is_array($p) ? $p : [];
        $reference("products[{$i}].categoryId", $p['categoryId'] ?? null, 'categories', $categories, true);
        $reference("products[{$i}].familyId", $p['familyId'] ?? null, 'product families', $productFamilies);
        $reference("products[{$i}].patternId", $p['patternId'] ?? null, 'patterns', $patterns);
        $reference("products[{$i}].artistId", $p['artistId'] ?? null, 'artists', $artists);
    }

    foreach (is_array($site['collections'] ?? null) ? $site['collections'] : [] as $i => $c) {
        $c = is_array($c) ? $c : [];
        $references("collections[{$i}].patternIds", $c['patternIds'] ?? null, 'patterns', $patterns);
        $references("collections[{$i}].productIds", $c['productIds'] ?? null, 'products', $products);
    }

    foreach (is_array($site['portfolios'] ?? null) ? $site['portfolios'] : [] as $i => $p) {
        $p = is_array($p) ? $p : [];
        $reference("portfolios[{$i}].categoryId", $p['categoryId'] ?? null, 'portfolioCategories/categories', $portfolioCategoriesSet, true);
        $reference("portfolios[{$i}].artistId", $p['artistId'] ?? null, 'artists', $artists);
        $references("portfolios[{$i}].patternIds", $p['patternIds'] ?? null, 'patterns', $patterns);
        $references("portfolios[{$i}].productIds", $p['productIds'] ?? null, 'products', $products);
    }

    foreach (is_array($site['artists'] ?? null) ? $site['artists'] : [] as $ai => $artist) {
        $artist = is_array($artist) ? $artist : [];
        $serviceIds = ids_set($artist['services'] ?? []);
        if (array_key_exists('signupFamilies', $artist)) {
            $references("artists[{$ai}].signupFamilies", $artist['signupFamilies'], 'product families', $productFamilies);
        }
        $inquiries = is_array($artist['inquiries'] ?? null) ? $artist['inquiries'] : [];
        foreach ($inquiries as $ii => $inq) {
            $inq = is_array($inq) ? $inq : [];
            $ownSet = isset($artist['id']) ? [$artist['id'] => true] : [];
            $reference("artists[{$ai}].inquiries[{$ii}].artistId", $inq['artistId'] ?? null, 'owning artist', $ownSet, true);
            $reference("artists[{$ai}].inquiries[{$ii}].serviceId", $inq['serviceId'] ?? null, 'artist.services', $serviceIds);
        }
    }

    foreach (is_array($site['education'] ?? null) ? $site['education'] : [] as $i => $item) {
        $item = is_array($item) ? $item : [];
        $reference("education[{$i}].categoryId", $item['categoryId'] ?? null, 'categories', $categories, true);
        $reference("education[{$i}].authorId", $item['authorId'] ?? null, 'artists', $artists, true);
        $references("education[{$i}].patternIds", $item['patternIds'] ?? null, 'patterns', $patterns);
        $references("education[{$i}].productIds", $item['productIds'] ?? null, 'products', $products);

        $lessonIds = ids_set($item['lessonList'] ?? []);
        $videos = is_array($item['videoFiles'] ?? null) ? $item['videoFiles'] : [];
        foreach ($videos as $vi => $video) {
            $video = is_array($video) ? $video : [];
            $reference("education[{$i}].videoFiles[{$vi}].lessonId", $video['lessonId'] ?? null, 'education.lessonList', $lessonIds);
        }

        $le = $item['liveEvent'] ?? null;
        if (is_array($le)) {
            if (!empty($le['instructorId']) && empty($le['instructorNameCustom'])) {
                $reference("education[{$i}].liveEvent.instructorId", $le['instructorId'], 'artists', $artists);
            }
            if (!empty($le['hostId']) && empty($le['hostCustom'])) {
                $reference("education[{$i}].liveEvent.hostId", $le['hostId'], 'artists', $artists);
            }
        }
    }

    foreach (is_array($site['stories'] ?? null) ? $site['stories'] : [] as $i => $s) {
        $s = is_array($s) ? $s : [];
        $reference("stories[{$i}].artistId", $s['artistId'] ?? null, 'artists', $artists, true);
    }

    $references('hero.featuredPatternIds', $site['hero']['featuredPatternIds'] ?? null, 'patterns', $patterns);

    $publishAt = function (string $path, $id, $value) use (&$issues): void {
        if ($value === null || $value === '') return;
        if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}/', $value) || strtotime($value) === false) {
            $issues[] = ['path' => "{$path}.publishAt", 'id' => is_string($id) ? $id : '', 'relation' => 'ISO date publishAt'];
        }
    };

    foreach (is_array($site['portfolios'] ?? null) ? $site['portfolios'] : [] as $i => $p) {
        $p = is_array($p) ? $p : [];
        $publishAt("portfolios[{$i}]", $p['id'] ?? '', $p['publishAt'] ?? null);
    }
    foreach (is_array($site['education'] ?? null) ? $site['education'] : [] as $i => $item) {
        $item = is_array($item) ? $item : [];
        $publishAt("education[{$i}]", $item['id'] ?? '', $item['publishAt'] ?? null);
    }

    $rawPages = $site['pages'] ?? null;
    foreach (['portfolio', 'academy'] as $pageKey) {
        $slides = is_array($rawPages) ? ($rawPages[$pageKey]['hero']['slides'] ?? null) : null;
        if (!is_array($slides)) continue;
        $seen = [];
        foreach (array_values($slides) as $index => $slide) {
            $slide = is_array($slide) ? $slide : [];
            $path = "pages.{$pageKey}.hero.slides[{$index}]";
            $id = isset($slide['id']) && is_string($slide['id']) ? trim($slide['id']) : '';
            if ($id === '' || isset($seen[$id])) {
                $issues[] = ['path' => "{$path}.id", 'id' => $id, 'relation' => 'unique hero slide id'];
            } else {
                $seen[$id] = true;
            }
            $src = isset($slide['src']) && is_string($slide['src']) ? trim($slide['src']) : '';
            $safe = str_starts_with($src, '/') && !str_starts_with($src, '//') && !str_contains($src, '..');
            if (!$safe) {
                $issues[] = ['path' => "{$path}.src", 'id' => $id, 'relation' => 'same-origin image path'];
            }
        }
    }

    $slugs = [];
    foreach (is_array($site['education'] ?? null) ? $site['education'] : [] as $item) {
        if (is_array($item) && !empty($item['slug']) && is_string($item['slug'])) $slugs[$item['slug']] = true;
    }
    $testimonialIds = [];
    foreach (is_array($site['testimonials'] ?? null) ? $site['testimonials'] : [] as $index => $t) {
        $t = is_array($t) ? $t : [];
        $id = isset($t['id']) && is_string($t['id']) ? trim($t['id']) : '';
        if ($id === '' || isset($testimonialIds[$id])) {
            $issues[] = ['path' => "testimonials[{$index}].id", 'id' => $id, 'relation' => 'unique testimonial id'];
        } else {
            $testimonialIds[$id] = true;
        }
        if (!empty($t['educationSlug'])) {
            $reference("testimonials[{$index}].educationSlug", $t['educationSlug'], 'education.slug', $slugs);
        }
    }

    return $issues;
}
