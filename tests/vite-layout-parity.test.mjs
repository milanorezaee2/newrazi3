import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("migration/App.tsx", "utf8");
const index = readFileSync("migration/index.html", "utf8");
const routerAdapter = readFileSync("migration/next-navigation.ts", "utf8");
const shell = readFileSync("src/components/layout/LocaleChrome.tsx", "utf8");
const transition = readFileSync("src/components/layout/PageTransition.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("Vite reuses the production locale shell, page transition, typography, focus and reduced-motion rules", () => {
  assert.match(app, /<LocaleChrome[\s\S]*?<Header settings=\{PREVIEW_CONTENT\.headerContent\}/);
  assert.match(app, /<Footer[\s\S]*?settings=\{PREVIEW_CONTENT\.footerContent\}/);
  assert.match(index, /<html lang="fa" dir="rtl">/);
  assert.match(index, /<body class="min-h-dvh flex flex-col">/);
  assert.match(index, /rel="preload" href="\/fonts\/iransanse-web\/IRANSansWeb\.woff2"/);
  assert.match(index, /rel="preload" href="\/fonts\/lalezar\/Lalezar-arabic\.woff2"/);
  assert.match(routerAdapter, /export function usePathname\(\): string \{\s*return useLocation\(\)\.pathname;/);
  assert.match(shell, /const isFullscreen = \/\\\/academy/);
  assert.match(shell, /<PageTransition>\{children\}<\/PageTransition>/);
  assert.match(transition, /className="anim-page"/);
  assert.match(css, /:focus-visible\s*\{[\s\S]*?outline: 2px solid var\(--accent\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?animation-duration: 0\.01ms !important/);
  assert.match(css, /@font-face/);
});
