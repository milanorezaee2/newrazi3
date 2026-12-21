import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");

test("the portfolio is the front door of the site", () => {
  const localePage = read("src/app/[locale]/page.tsx");
  assert.match(localePage, /redirect\("\/portfolio"\)/);

  const rootPage = read("src/app/page.tsx");
  assert.match(rootPage, /redirect\("\/portfolio"\)/);

  /* The public site is Persian only: `/` is rewritten onto the portfolio, and
     any language prefix is a legacy address that redirects away. */
  const middleware = read("src/middleware.ts");
  assert.match(middleware, /NextResponse\.rewrite\(url, \{ request: \{ headers: rewriteHeaders \} \}\)/);
  assert.match(middleware, /NextResponse\.redirect\(url, 308\)/);
  assert.match(middleware, /x-rosie-internal-locale-rewrite/);
  assert.match(middleware, /prefixed && isInternalLocaleRewrite/);
  assert.match(middleware, /pathname\.match\(\/\^\\\/\(fa\|en\)/);
});

test("navigation and the wordmark lead with the portfolio", () => {
  const header = read("src/components/layout/Header.tsx");
  const defaults = read("src/lib/site-chrome-content.ts");
  const portfolioIndex = defaults.indexOf('id: "portfolio"');
  const academyIndex = defaults.indexOf('id: "academy"');
  assert.ok(portfolioIndex > -1 && academyIndex > -1, "both destinations are in the header defaults");
  assert.ok(portfolioIndex < academyIndex, "the portfolio link comes first by default");
  assert.match(header, /portfolioContentHref\(locale, headerCopy\.brandHref, "\/portfolio"\)/);

  const footer = read("src/components/layout/Footer.tsx");
  assert.ok(
    footer.indexOf('href(locale, "/portfolio")') < footer.indexOf('href(locale, "/academy")'),
    "the portfolio group leads the footer too",
  );
});

test("retired public routes answer with a permanent 301 to a surviving page", () => {
  const config = read("next.config.ts");
  const academyList = config.match(/const RETIRED_TO_ACADEMY = \[([\s\S]*?)\] as const;/);
  const portfolioList = config.match(/const RETIRED_TO_PORTFOLIO = \[([\s\S]*?)\] as const;/);
  assert.ok(academyList && portfolioList, "both redirect lists exist");

  const entries = [...academyList[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const section of ["patterns", "styles", "spaces", "collections"]) assert.ok(entries.includes(section));

  const portfolioEntries = [...portfolioList[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const section of ["shop", "marketplace", "artists", "about"]) {
    assert.ok(portfolioEntries.includes(section));
  }

  /* Enquiry pages now resolve to the single entry page. */
  const startList = config.match(/const RETIRED_TO_START = \[([\s\S]*?)\] as const;/);
  assert.ok(startList, "the start redirect list exists");
  const startEntries = [...startList[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const section of ["contact", "custom-order"]) assert.ok(startEntries.includes(section));
  assert.match(config, /destination: `\/\$\{locale\}\/start`/);

  assert.match(config, /statusCode: 301 as const/);
  assert.match(config, /source: `\/\$\{locale\}\/\$\{section\}\/:path\*`/);
});

test("the 404 page offers exactly the two destinations the site still has", () => {
  const view = read("src/components/ui/NotFoundView.tsx");
  /* Prefix-free addresses: the public site is Persian only. */
  assert.match(view, /"\/portfolio"/);
  assert.match(view, /"\/academy"/);
  assert.doesNotMatch(view, /\/\$\{locale\}\/(portfolio|academy)/);
  for (const removed of ["/patterns", "/shop", "/marketplace", "/artists"]) {
    assert.equal(view.includes(`"${removed}"`), false, `404 must not link to removed ${removed}`);
  }
});

test("each page links to the other so the two sections form a loop", () => {
  const portfolio = read("src/components/pages/PortfolioPageView.tsx");
  assert.match(portfolio, /href\(locale, "\/academy"\)/, "portfolio links to the academy");
  assert.match(portfolio, /<EducationCard item=\{item\}/, "portfolio shows academy courses");

  const academy = read("src/components/pages/AcademyPageView.tsx");
  assert.match(academy, /href\(locale, "\/portfolio"\)/, "academy links to the portfolio");
  assert.match(academy, /<PortfolioCard item=\{work\}/, "academy shows portfolio works");
});
