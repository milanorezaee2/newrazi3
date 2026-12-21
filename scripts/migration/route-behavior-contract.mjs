import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const nextConfig = readFileSync(resolve(root, "next.config.ts"), "utf8");
const middleware = readFileSync(resolve(root, "src/middleware.ts"), "utf8");
const seoUrls = readFileSync(resolve(root, "src/lib/seo/urls.ts"), "utf8");

function stringArray(name) {
  const match = nextConfig.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\] as const;`));
  if (!match) throw new Error(`Could not read ${name} from next.config.ts`);
  return [...match[1].matchAll(/["']([^"']+)["']/g)].map((entry) => entry[1]);
}

export function collectRouteBehaviorContract() {
  const matcher = middleware.match(/matcher:\s*\[([\s\S]*?)\]/)?.[1];
  if (!matcher) throw new Error("Could not read middleware matcher");
  const matcherValues = [...matcher.matchAll(/["']([^"']+)["']/g)].map((entry) => entry[1]);
  if (!middleware.includes("NextResponse.redirect(url, 308)")) throw new Error("Legacy locale redirect status changed");
  if (!middleware.includes("NextResponse.redirect(filterUrl, 301)")) throw new Error("Legacy filter redirect status changed");
  if (!middleware.includes("NextResponse.rewrite(url")) throw new Error("Clean-route locale rewrite changed");
  if (!seoUrls.includes('isPortfolio ? "discipline" : isAcademy ? "category" : null')) {
    throw new Error("Legacy filter query mapping changed");
  }

  const localeRedirects = ["fa", "en"].map((locale) => ({
    from: `/${locale}/:path*`,
    to: "/:path*",
    status: 308,
    note: locale === "en" ? "English legacy paths resolve to the Persian public route" : "Persian legacy prefix is removed",
  }));
  const retiredRedirects = [
    ["RETIRED_TO_ACADEMY", "/:locale/academy"],
    ["RETIRED_TO_START", "/:locale/start"],
    ["RETIRED_TO_PORTFOLIO", "/:locale/portfolio"],
  ].flatMap(([name, destination]) => stringArray(name).flatMap((section) => [
    { from: `/:locale/${section}`, to: destination, status: 301, group: name },
    { from: `/:locale/${section}/:path*`, to: destination, status: 301, group: name },
  ]));

  return {
    schemaVersion: 1,
    generatedFrom: ["next.config.ts", "src/middleware.ts", "src/lib/seo/urls.ts"],
    nextRedirects: [
      { from: "/admin", to: "/admin/fa", status: 307, temporary: true },
      { from: "/fa/admin", to: "/admin/fa", status: 307, temporary: true },
      { from: "/en/admin", to: "/admin/en", status: 307, temporary: true },
      ...retiredRedirects,
    ],
    middlewareBehavior: {
      legacyLocalePrefixes: localeRedirects,
      cleanPublicPaths: {
        behavior: "internal-rewrite",
        destinationTemplate: "/fa/:path*",
        rootDestination: "/fa/portfolio",
        visibleUrlChanges: false,
      },
      legacyFilters: [
        { from: "/academy?category=:slug", to: "/academy/category/:slug", status: 301, queryRemoved: true },
        { from: "/portfolio?discipline=:slug", to: "/portfolio/category/:slug", status: 301, queryRemoved: true },
        { from: "/?discipline=:slug", to: "/portfolio/category/:slug", status: 301, queryRemoved: true },
      ],
      admin: {
        shortPath: "/admin -> /admin/fa",
        legacyLocalePaths: ["/fa/admin -> /admin/fa", "/en/admin -> /admin/en"],
        accessControlledByMiddleware: true,
        temporaryLoginBypassFlag: "ADMIN_LOGIN_DISABLED",
      },
      matcherExclusions: matcherValues,
    },
  };
}
