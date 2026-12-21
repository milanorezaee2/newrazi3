import { legacyLocaleTarget, retiredPublicTarget } from "./route-compat.mjs";

const RESERVED_SLUGS = new Set([
  "admin", "api", "og", "new", "edit", "category", "categories", "tag", "live", "broadcast",
  "login", "signup", "start", "portfolio", "academy", "_next",
]);

function validSlug(value) {
  return typeof value === "string"
    && value.length > 0
    && value.length <= 60
    && !RESERVED_SLUGS.has(value)
    && /^[a-z0-9\u0600-\u06ff]+(?:-[a-z0-9\u0600-\u06ff]+)*$/.test(value);
}

function cleanFilterSlug(input) {
  const fixes = { "ي": "ی", "ك": "ک", "ة": "ه", "أ": "ا", "إ": "ا", "آ": "ا", "ؤ": "و", "ئ": "ی", "ۀ": "ه" };
  const digits = { "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9", "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };
  const normalized = String(input ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064A\u0643\u0629\u0623\u0625\u0622\u0624\u0626\u06C0]/g, (character) => fixes[character] ?? character)
    .replace(/[\u200c\u200f\u200e]/g, " ")
    .replace(/[۰-۹٠-٩]/g, (character) => digits[character] ?? character)
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return validSlug(normalized) ? normalized : "";
}

function isPublished(item) {
  if (!item || (item.draftStatus !== undefined && item.draftStatus !== "published")) return false;
  if (!item.publishAt) return true;
  const at = Date.parse(item.publishAt);
  return !Number.isFinite(at) || at <= Date.now();
}

function isStudioPortfolio(item) {
  return item?.showcase === "site" || (item?.showcase !== "artist" && item?.draftStatus === undefined);
}

/** Resolve the redirects implemented by Next config and middleware in the same order. */
export function resolvePreviewRedirect(pathname, search = "") {
  const query = search.startsWith("?") ? search : search ? `?${search}` : "";
  if (pathname === "/admin") return { pathname: "/admin/fa", search: query, status: 307, reason: "admin_short_path" };

  const legacyAdmin = legacyLocaleTarget(pathname);
  if (pathname === "/fa/admin" || pathname === "/en/admin") {
    return { pathname: legacyAdmin, search: query, status: 307, reason: "legacy_admin_path" };
  }

  const retired = retiredPublicTarget(pathname);
  if (retired) return { pathname: retired, search: query, status: 301, reason: "retired_section" };

  const localeTarget = legacyLocaleTarget(pathname);
  if (localeTarget !== null) return { pathname: localeTarget, search: query, status: 308, reason: "legacy_locale_prefix" };

  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (normalized !== pathname) return { pathname: normalized, search: query, status: 308, reason: "trailing_slash" };

  const params = new URLSearchParams(query);
  const withoutLocale = pathname.replace(/^\/(?:fa|en)(?=\/|$)/, "") || "/";
  const isPortfolio = withoutLocale === "/portfolio" || withoutLocale === "/";
  const isAcademy = withoutLocale === "/academy";
  const key = isPortfolio ? "discipline" : isAcademy ? "category" : null;
  const slug = key ? cleanFilterSlug(params.get(key)) : "";
  if (slug) {
    const section = isPortfolio ? "portfolio" : "academy";
    return { pathname: `/${section}/category/${encodeURIComponent(slug)}`, search: "", status: 301, reason: "legacy_category_filter" };
  }
  return null;
}

/** Identify content URLs whose unknown/unpublished items must return an HTTP 404. */
export function isContentPagePath(pathname) {
  const path = legacyLocaleTarget(pathname) ?? pathname ?? "/";
  return /^\/(?:academy|portfolio)\//.test(path);
}

export function isKnownPreviewRoute(pathname, content) {
  let path = pathname || "/";
  const localeTarget = legacyLocaleTarget(path);
  if (localeTarget !== null) path = localeTarget;
  if (resolvePreviewRedirect(pathname)) return true;
  if (path === "/" || path === "/start" || path === "/portfolio" || path === "/academy" || path === "/login" || path === "/signup") return true;
  if (path === "/admin" || path.startsWith("/admin/")) return true;
  if (retiredPublicTarget(pathname)) return true;

  const category = path.match(/^\/(academy|portfolio)\/category\/([^/]+)$/);
  if (category) return validSlug(category[2]) && content.categories.some((entry) => entry.slug === category[2]);

  const portfolio = path.match(/^\/portfolio\/([^/]+)$/);
  if (portfolio) return content.portfolios.some((entry) => entry.slug === portfolio[1] && isStudioPortfolio(entry) && isPublished(entry));

  const academy = path.match(/^\/academy\/([^/]+)(?:\/(live|broadcast))?$/);
  if (academy) {
    const item = content.education.find((entry) => entry.slug === academy[1] && isPublished(entry));
    if (!item) return false;
    if (academy[2] === "live" || academy[2] === "broadcast") {
      return item.type === "webinar" || item.type === "workshop";
    }
    return true;
  }

  return false;
}
