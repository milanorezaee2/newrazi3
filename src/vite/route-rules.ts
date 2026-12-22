/**
 * قوانین هدایت آدرس‌های قدیمی — دقیقاً بر اساس next.config.ts و middleware.ts قبلی،
 * تا هیچ لینک قدیمی یا اسلاگی شکسته نشود.
 */
import { legacyFilterTarget } from "@/lib/seo/urls";

const RETIRED_TO_ACADEMY = ["patterns", "styles", "spaces", "collections"];
const RETIRED_TO_START = ["contact", "custom-order", "collaborate", "hire"];
const RETIRED_TO_PORTFOLIO = [
  "about", "razieh", "artists", "artist", "projects", "custom", "stories", "shop", "marketplace",
  "checkout", "account", "favorites", "delivery", "verify", "faq", "returns", "legal", "search", "creators/join",
];

const RETIRED_PAIRS: Array<[string, string]> = [
  ...RETIRED_TO_ACADEMY.map((s) => [s, "/academy"] as [string, string]),
  ...RETIRED_TO_START.map((s) => [s, "/start"] as [string, string]),
  ...RETIRED_TO_PORTFOLIO.map((s) => [s, "/portfolio"] as [string, string]),
].sort(([a], [b]) => b.length - a.length);

export function retiredPublicTarget(pathname: string): string | null {
  const withoutLocale = pathname.replace(/^\/(fa|en)(?=\/|$)/, "") || "/";
  const normalized = withoutLocale.length > 1 ? withoutLocale.replace(/\/+$/, "") : withoutLocale;
  for (const [section, dest] of RETIRED_PAIRS) {
    if (normalized === `/${section}` || normalized.startsWith(`/${section}/`)) return dest;
  }
  return null;
}

/**
 * برمی‌گرداند URL مقصد برای بازنویسی در مرورگر، یا null اگر همین مسیر باید مستقیم رندر شود.
 */
export function computeRedirect(pathname: string, search: string): string | null {
  // ۱) پیشوندهای پنل ادمین
  if (pathname === "/admin" || pathname === "/admin/") return "/admin/fa";
  if (pathname === "/fa/admin" || pathname === "/fa/admin/") return "/admin/fa";
  if (pathname === "/en/admin" || pathname === "/en/admin/") return "/admin/en";

  // ۲) بخش‌های بازنشسته (next.config.ts → 301)
  const retired = retiredPublicTarget(pathname);
  if (retired) return retired;

  // ۳) پیشوندهای قدیمی زبان (/fa/... و /en/...) با حفظ آدرس اصلی بدون زبان (مطابق middleware 308)
  const prefixed = pathname.match(/^\/(fa|en)(?=\/|$)/);
  if (prefixed) {
    const rest = pathname.slice(prefixed[0].length) || "/";
    return `${rest === "/" ? "/" : rest}${search}`;
  }

  // ۴) پیمایش دسته از ریشهٔ سایت (/) مستقیم به مسیر دستهٔ پورتفولیو برسد
  if (/^\/category\/[^/]+$/.test(pathname)) {
    return `/portfolio${pathname}`;
  }

  // ۵) فیلترهای قدیمی با کوئری (/academy?category=x → /academy/category/x)
  const params = new URLSearchParams(search);
  const filtered = legacyFilterTarget(pathname, params);
  if (filtered) return filtered;

  return null;
}
