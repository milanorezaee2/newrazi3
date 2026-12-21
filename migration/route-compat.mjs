/** Public locale prefixes are legacy URLs; the Vite preview uses the clean Next public paths. */
const RETIRED_ROUTES = [
  ...["patterns", "styles", "spaces", "collections"].map((path) => [path, "/academy"]),
  ...["contact", "custom-order", "collaborate", "hire"].map((path) => [path, "/start"]),
  ...[
    "about", "razieh", "artists", "artist", "projects", "custom", "stories", "shop", "marketplace",
    "checkout", "account", "favorites", "delivery", "verify", "faq", "returns", "legal", "search", "creators/join",
  ].map((path) => [path, "/portfolio"]),
].sort(([left], [right]) => right.length - left.length);

/** Public locale prefixes are legacy URLs; the Vite preview uses the clean Next public paths. */
export function legacyLocaleTarget(pathname) {
  if (pathname === "/fa/admin") return "/admin/fa";
  if (pathname === "/en/admin") return "/admin/en";
  const match = pathname.match(/^\/(fa|en)(?=\/|$)/);
  if (!match) return null;
  const rest = pathname.slice(match[0].length) || "/";
  return rest === "/" ? "/portfolio" : rest;
}

/** Match the retired public-section redirects in next.config.ts, including nested legacy URLs. */
export function retiredPublicTarget(pathname) {
  const withoutLocale = pathname.replace(/^\/(fa|en)(?=\/|$)/, "") || "/";
  const normalized = withoutLocale.length > 1 ? withoutLocale.replace(/\/+$/, "") : withoutLocale;
  for (const [section, destination] of RETIRED_ROUTES) {
    if (normalized === `/${section}` || normalized.startsWith(`/${section}/`)) return destination;
  }
  return null;
}
