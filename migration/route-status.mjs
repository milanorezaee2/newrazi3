import { legacyLocaleTarget, retiredPublicTarget } from "./route-compat.mjs";

/** Identify URLs that resolve to a real page (or deliberate legacy redirect) in the Vite preview. */
export function isContentPagePath(pathname) {
  let path = pathname || "/";
  const localeTarget = legacyLocaleTarget(path);
  if (localeTarget) path = localeTarget;
  return /^\/(?:academy|portfolio)\//.test(path);
}

export function isKnownPreviewRoute(pathname, content) {
  let path = pathname || "/";
  const localeTarget = legacyLocaleTarget(path);
  if (localeTarget) path = localeTarget;
  if (path === "/" || path === "/start" || path === "/portfolio" || path === "/academy" || path === "/login" || path === "/signup") return true;
  if (path === "/admin" || path.startsWith("/admin/")) return true;
  if (retiredPublicTarget(pathname)) return true;

  const category = path.match(/^\/(academy|portfolio)\/category\/([^/]+)$/);
  if (category) return content.categories.some((entry) => entry.slug === category[2]);

  const portfolio = path.match(/^\/portfolio\/([^/]+)$/);
  if (portfolio) return content.portfolios.some((entry) => entry.slug === portfolio[1]);

  const academy = path.match(/^\/academy\/([^/]+)(?:\/(live|broadcast))?$/);
  if (academy) {
    const item = content.education.find((entry) => entry.slug === academy[1]);
    if (!item) return false;
    return academy[2] !== "broadcast" || item.type === "webinar" || item.type === "workshop";
  }

  return false;
}
