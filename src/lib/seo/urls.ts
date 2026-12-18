import type { Locale, Localized } from "@/lib/i18n/types";

/**
 * ساختار لینک سایت — یک منبع حقیقت برای همهٔ آدرس‌ها.
 *
 * قواعد:
 *   · اسلاگ همیشه لاتین و خوانا: `pattern-design`, نه `%D8%B7%D8%B1%D8%A7%D8%AD%DB%8C`.
 *   · هر صفحه یک آدرس ثابت و یکتا دارد؛ هیچ صفحه‌ای با `?id=` یا `?category=`
 *     شناخته نمی‌شود، چون آن آدرس‌ها ایندکس نمی‌شوند و با فیلتر کردن عوض می‌شوند.
 *   · سایت فعلاً فقط فارسی است، پس هیچ آدرسی پیشوند زبان ندارد: `/academy`،
 *     نه `/fa/academy`. اگر روزی دو زبانه شد، `url()` همان‌جا نقطهٔ تغییر است.
 *   · دسته‌ها مسیر واقعی دارند: `/academy/category/pattern-design`.
 */

export const SEO_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://rosieatelier.com").replace(/\/$/, "");

/** آدرس مطلق برای کنونیکال، og:url و sitemap. */
export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SEO_SITE_URL}${clean}`;
}

/* ══════════════════════════════════════════════════════════════
   Slug
   ══════════════════════════════════════════════════════════════ */

/** آدرس‌هایی که یک اسلاگ نباید اشغال کند. */
const RESERVED = new Set([
  "admin",
  "api",
  "og",
  "new",
  "edit",
  "category",
  "categories",
  "tag",
  "live",
  "broadcast",
  "login",
  "signup",
  "start",
  "portfolio",
  "academy",
  "_next",
]);

/** حروف فارسی/عربی که شکل درست‌شان در آدرس فرق دارد. */
const LETTER_FIXES: Record<string, string> = {
  "ي": "ی",
  "ك": "ک",
  "ۀ": "ه",
  "ة": "ه",
  "أ": "ا",
  "إ": "ا",
  "آ": "ا",
  "ؤ": "و",
  "ئ": "ی",
};

const DIGITS: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

/**
 * یک اسلاگ تمیز: حروف کوچک لاتین، رقم و خط تیره.
 *
 * اگر متن فقط فارسی باشد، همان حروف فارسی نگه داشته می‌شوند (آدرس معتبر است،
 * فقط مرورگر آن را کدگذاری می‌کند) تا هیچ صفحه‌ای بی‌آدرس نماند. عربی/فارسی
 * هم یکدست می‌شود (ي → ی) تا دو آدرس برای یک کلمه ساخته نشود.
 */
export function cleanSlug(input: string, fallback = ""): string {
  const normalized = String(input ?? "")
    .normalize("NFKD")
    /* «Café» → «cafe», not «caf»: the accent comes off, the letter stays. */
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064A\u0643\u0629\u0623\u0625\u0622\u0624\u0626\u06C0]/g, (char) => LETTER_FIXES[char] ?? char)
    .replace(/[\u200c\u200f\u200e]/g, " ")
    .replace(/[۰-۹٠-٩]/g, (char) => DIGITS[char] ?? char)
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  if (!normalized || RESERVED.has(normalized)) {
    return fallback ? cleanSlug(fallback) : "";
  }
  return normalized;
}

/**
 * اسلاگ یک محتوا از عنوان دوزبانه‌اش.
 *
 * ترجیح با انگلیسی است: `/academy/pattern-design` هم برای بازدیدکننده خوانا
 * است و هم لاتین می‌ماند، که برای آدرس‌های پایدار و اشتراک‌گذاری بهتر است.
 */
export function slugFromTitle(title: Localized, fallback = "item"): string {
  const fromEnglish = cleanSlug(title?.en ?? "");
  if (fromEnglish) return fromEnglish;
  const fromPersian = cleanSlug(title?.fa ?? "");
  return fromPersian || cleanSlug(fallback) || "item";
}

/** اگر اسلاگ تکراری بود، یک شمارهٔ خوانا اضافه می‌کند. */
export function uniqueSlug(candidate: string, taken: Iterable<string>): string {
  const used = new Set(Array.from(taken, (slug) => slug.toLowerCase()));
  const base = candidate || "item";
  if (!used.has(base.toLowerCase())) return base;
  let counter = 2;
  while (used.has(`${base}-${counter}`.toLowerCase())) counter += 1;
  return `${base}-${counter}`;
}

/* ══════════════════════════════════════════════════════════════
   الگوی آدرس‌ها
   ══════════════════════════════════════════════════════════════ */

export type Collection = "portfolio" | "academy";

/** مسیر یک محتوا: `/fa/portfolio/<slug>` یا `/fa/academy/<slug>`. */
export function itemPath(collection: Collection, slug: string): string {
  return `/${collection}/${cleanSlug(slug) || "item"}`;
}

/** مسیر یک دسته: `/fa/academy/category/pattern-design`. */
export function categoryPath(collection: Collection, slug: string): string {
  return `/${collection}/category/${cleanSlug(slug) || "all"}`;
}

/** مسیر یک صفحهٔ ثابت. */
export function pagePath(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean === "/" ? "" : clean.replace(/\/+$/, "");
}

/**
 * آدرس عمومی یک صفحه.
 *
 * سایت فارسی و تک‌زبانه است، پس آدرس زبان ندارد: `/academy/category/x`.
 * پارامتر `locale` فقط برای سازگاری امضاها و مسیرهای پنل نگه داشته شده است.
 */
export function url(_locale: Locale, path: string): string {
  return pagePath(path) || "/";
}

/** آدرس با زبان، از پیشوند دسته‌بندی. */
export function localized(
  locale: Locale,
  collection: Collection,
  target: { kind: "item"; slug: string } | { kind: "category"; slug: string } | { kind: "all" },
): string {
  if (target.kind === "all") return url(locale, `/${collection}`);
  if (target.kind === "item") return url(locale, itemPath(collection, target.slug));
  return url(locale, categoryPath(collection, target.slug));
}

/* ══════════════════════════════════════════════════════════════
   Breadcrumb — هم برای نمایش، هم برای JSON-LD
   ══════════════════════════════════════════════════════════════ */

export interface CrumbSeed {
  label: string;
  /** مسیر بدون زبان؛ برای آخرین قلم خالی می‌ماند. */
  path?: string;
}

/** آیتم‌های BreadcrumbList برای گوگل. */
export function breadcrumbLd(crumbs: CrumbSeed[], locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      ...(crumb.path ? { item: absoluteUrl(url(locale, crumb.path)) } : {}),
    })),
  };
}

/* ══════════════════════════════════════════════════════════════
   متادیتای صفحه‌های فهرست و دسته
   ══════════════════════════════════════════════════════════════ */

export interface CollectionMetaInput {
  collection: Collection;
  locale: Locale;
  title: string;
  description: string;
  /** اسلاگ دسته، اگر این صفحه یک دسته است. */
  categorySlug?: string;
  /** تصویر اجتماعی. */
  image?: string;
}

/**
 * کنونیکال یک فهرست یا یک دسته.
 *
 * hreflang حذف شده است: سایت یک نسخهٔ فارسی دارد، و اعلام یک `en` که وجود ندارد
 * در جست‌وجو به‌عنوان صفحهٔ ناقص خوانده می‌شود. یک آدرس، یک کنونیکال.
 */
export function collectionAlternates(
  collection: Collection,
  locale: Locale,
  categorySlug?: string,
) {
  const path = categorySlug ? categoryPath(collection, categorySlug) : `/${collection}`;
  return { canonical: url(locale, path) };
}

/** آیا این مسیر یک آدرس تکراری است؟ (برای هشدار پنل) */
export function duplicateSlugs(items: { slug?: string }[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const item of items) {
    const slug = (item.slug ?? "").trim().toLowerCase();
    if (!slug) continue;
    if (seen.has(slug)) duplicates.add(slug);
    seen.add(slug);
  }
  return Array.from(duplicates);
}

/**
 * آدرس‌های قدیمی `?category=` و `?discipline=` را به مسیر تازه تبدیل می‌کند.
 * در middleware استفاده می‌شود تا لینک‌های ایندکس‌شده با 301 منتقل شوند.
 */
export function legacyFilterTarget(pathname: string, search: URLSearchParams): string | null {
  const withoutLocale = pathname.replace(/^\/(fa|en)(?=\/|$)/, "") || "/";
  const isPortfolio = withoutLocale === "/portfolio" || withoutLocale === "/";
  const isAcademy = withoutLocale === "/academy";
  const key = isPortfolio ? "discipline" : isAcademy ? "category" : null;
  if (!key) return null;
  const slug = cleanSlug(search.get(key) ?? "");
  if (!slug) return null;
  const collection: Collection = isPortfolio ? "portfolio" : "academy";
  return categoryPath(collection, slug);
}
