import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_LOGIN_DISABLED } from "@/lib/admin-access";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/types";
import { readSessionToken, SESSION_COOKIE } from "@/lib/session";
import { applySecurityHeaders, createContentSecurityPolicy } from "@/lib/security/headers";
import { ensureCsrfToken } from "@/lib/security/csrf";
import { legacyFilterTarget } from "@/lib/seo/urls";

const INTERNAL_LOCALE_REWRITE_HEADER = "x-rosie-internal-locale-rewrite";

function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const nonce = createNonce();
  // A clean public route is internally rewritten to /fa/…; Next may invoke this
  // middleware again for that rewritten path. Mark and allow only that second pass
  // so the legacy-prefix redirect does not bounce the rewrite back to the clean URL.
  const isInternalLocaleRewrite = req.headers.get(INTERNAL_LOCALE_REWRITE_HEADER) === "1";

  // Next.js reads the forwarded CSP nonce and attaches it to its streamed RSC and hydration scripts.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.delete(INTERNAL_LOCALE_REWRITE_HEADER);
  requestHeaders.set("x-nonce", nonce);
  // The root layout sits above the [locale] segment and receives no params,
  // so forward the locale for correct <html lang/dir> per locale.
  const firstSeg = pathname.split("/").filter(Boolean);
  const pathLocale =
    firstSeg[0] === "admin"
      ? firstSeg[1]
      : firstSeg[0];
  requestHeaders.set(
    "x-locale",
    LOCALES.includes(pathLocale as never) ? (pathLocale as string) : DEFAULT_LOCALE,
  );
  requestHeaders.set("Content-Security-Policy", createContentSecurityPolicy(req, nonce));
  let res = NextResponse.next({ request: { headers: requestHeaders } });
  res = applySecurityHeaders(req, res, nonce);
  ensureCsrfToken(req, res);

  /* -------- مسیرهای پنل ادمین (/admin/[locale]/) -------- */
  // این مسیرها از layout سایت جدا هستند
  const adminMatch = pathname.match(/^\/admin\/([^/]+)(\/.*)?$/);
  if (adminMatch) {
    const rest = adminMatch[2] ?? "";

    // TEMPORARY: the owner requested direct public access to the admin panel.
    if (ADMIN_LOGIN_DISABLED) {
      if (rest === "/login" || rest === "/login/") {
        const panelUrl = req.nextUrl.clone();
        panelUrl.pathname = `/admin/${adminMatch[1]}`;
        return applySecurityHeaders(req, NextResponse.redirect(panelUrl), nonce);
      }
      return res;
    }

    // صفحه لاگین ادمین نیازی به بررسی نشست ندارد
    if (rest === "/login" || rest === "/login/") return res;

    // بقیه مسیرهای ادمین نیاز به نقش admin دارند
    const sessionToken = req.cookies.get(SESSION_COOKIE)?.value;
    const session = await readSessionToken(sessionToken);
    if (!session || session.role !== "admin") {
      const locale = adminMatch[1];
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = `/admin/${locale}/login`;
      loginUrl.search = "";
      loginUrl.searchParams.set("next", `${req.nextUrl.pathname}${req.nextUrl.search}`);
      return applySecurityHeaders(req, NextResponse.redirect(loginUrl), nonce);
    }
    return res;
  }

  /*
   * -------- زبان سایت: فقط فارسی --------
   * The public site is Persian only. `/fa/...` is a legacy address now, so it
   * moves to the clean path with a 308 (`/fa/academy` → `/academy`), and
   * `/en/...` — which only carries half-written English copy — goes to its
   * Persian counterpart. Neither keeps a working prefixed URL, so crawlers
   * settle on one address per page.
   */
  const prefixed = pathname.match(/^\/(fa|en)(?=\/|$)/);
  if (prefixed && isInternalLocaleRewrite) return res;
  if (prefixed) {
    const rest = pathname.slice(prefixed[0].length) || "/";
    const url = req.nextUrl.clone();
    url.pathname = rest === "/" ? "/" : rest;
    return applySecurityHeaders(req, NextResponse.redirect(url, 308), nonce);
  }

  /*
   * Old filter links (`/academy?category=botanical`, `/portfolio?discipline=x`)
   * move to the category's real path with a 301.
   */
  const filteredPath = legacyFilterTarget(pathname, req.nextUrl.searchParams);
  if (filteredPath) {
    const filterUrl = req.nextUrl.clone();
    filterUrl.pathname = filteredPath;
    filterUrl.search = "";
    return applySecurityHeaders(req, NextResponse.redirect(filterUrl, 301), nonce);
  }

  /*
   * The internal route tree still lives at `/[locale]/…`; the public URL has no
   * prefix, so a clean path is rewritten to the Persian tree without bouncing
   * the browser. Admin and api are handled above and never reach this.
   */
  const url = req.nextUrl.clone();
  url.pathname = `/${DEFAULT_LOCALE}${pathname === "/" ? "/portfolio" : pathname}`;
  const rewriteHeaders = new Headers(requestHeaders);
  rewriteHeaders.set(INTERNAL_LOCALE_REWRITE_HEADER, "1");
  return applySecurityHeaders(
    req,
    NextResponse.rewrite(url, { request: { headers: rewriteHeaders } }),
    nonce,
  );
}

export const config = {
  // `og` renders social cards at the root (no locale prefix) and must not be rewritten to `/{locale}/og`.
  matcher: ["/((?!api|og|_next|fonts|images|favicon.ico|.*\\..*).*)"],
};
