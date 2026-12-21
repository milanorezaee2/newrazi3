import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { legacyLocaleTarget, retiredPublicTarget } from "../migration/route-compat.mjs";

const app = readFileSync("migration/App.tsx", "utf8");
const redirects = JSON.parse(readFileSync("docs/routing-behavior-contract.json", "utf8"));

test("clean public entry and legacy locale URLs land on the same Vite routes", () => {
  assert.equal(legacyLocaleTarget("/fa/portfolio"), "/portfolio");
  assert.equal(legacyLocaleTarget("/en/academy/pattern-design-foundations"), "/academy/pattern-design-foundations");
  assert.equal(legacyLocaleTarget("/fa"), "/portfolio");
  assert.equal(legacyLocaleTarget("/en/admin"), "/admin/en");
  assert.equal(legacyLocaleTarget("/fa/admin"), "/admin/fa");
  assert.equal(legacyLocaleTarget("/portfolio"), null);

  assert.match(app, /<Route path="\/" element=\{<RootPreview \/>} \/>/);
  assert.match(app, /function RootPreview\(\)[\s\S]*navigate\(`\/portfolio\$\{location\.search\}\$\{location\.hash\}`/);
  assert.match(app, /<Route path="\/academy\/category\/:category" element=\{<AcademyPreview \/>} \/>/);
  assert.match(app, /<Route path="\/portfolio\/category\/:category"/);
  assert.match(app, /<Route path="\/fa\/\*" element=\{<LegacyLocaleRedirect \/>} \/>/);
  assert.match(app, /<Route path="\/en\/\*" element=\{<LegacyLocaleRedirect \/>} \/>/);
  assert.match(app, /category: category \?\? searchParams\.get\("category"\)/);
});

test("retired public sections keep the same destinations as the Next redirect contract", () => {
  const legacy = redirects.nextRedirects.filter((entry) => entry.group && !entry.from.endsWith("/:path*"));
  assert.equal(legacy.length, 27);
  for (const entry of legacy) {
    const section = entry.from.replace(/^\/:locale\//, "");
    const target = entry.to.replace(/^\/:locale/, "");
    assert.equal(retiredPublicTarget(`/${section}`), target, `${section} keeps its redirect`);
    assert.equal(retiredPublicTarget(`/${section}/older-deep-link`), target, `${section} nested links keep their redirect`);
    assert.equal(retiredPublicTarget(`/fa/${section}`), target, `${section} locale-prefixed link is handled`);
  }
  assert.match(app, /<Route path="\*" element=\{<LegacyOrNotice \/>} \/>/);
  assert.match(app, /retiredPublicTarget\(location\.pathname\)/);
});

test("legacy URL navigation preserves query string and hash in the redirect adapter", () => {
  assert.match(app, /search: location\.search, hash: location\.hash/);
  assert.match(app, /<Navigate to=\{\{ pathname: target, search: location\.search, hash: location\.hash \}\} replace \/>/);
});
