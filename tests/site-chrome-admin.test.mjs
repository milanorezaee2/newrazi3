import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");

test("header settings have defaults for legacy content and drive public navigation", () => {
  const model = read("src/lib/site-chrome-content.ts");
  const editor = read("src/components/admin/HeaderManager.tsx");
  const header = read("src/components/layout/Header.tsx");
  const layout = read("src/app/[locale]/layout.tsx");

  assert.match(model, /DEFAULT_HEADER_CONTENT/);
  assert.match(model, /resolveHeaderContent/);
  assert.match(model, /brandStudio: "Atelier"/);
  assert.match(model, /content\.brandStudio === "Atelie"/);
  assert.match(editor, /setMediaOpen\(true\)/);
  assert.match(editor, /links: \[\.\.\.content\.links, \{/);
  assert.match(editor, /links: content\.links\.filter\(\(_, i\) => i !== index\)/);
  assert.match(editor, /moveLink\(index, -1\)/);
  assert.match(editor, /پیش‌نمایش زندهٔ لوگوموشن هدر/);
  assert.match(editor, /<Logo motion tone="photo"/);
  assert.match(header, /headerCopy\.links\.map/);
  assert.match(layout, /<Header key="header" settings=\{site\.headerContent\} \/>/);
});

test("site brand motion centers the R crest, moves it into place, then reveals letters every ten seconds", () => {
  const logo = read("src/components/layout/Logo.tsx");
  const css = read("src/app/globals.css");
  const header = read("src/components/layout/Header.tsx");
  const footer = read("src/components/layout/Footer.tsx");

  assert.match(logo, /setInterval\(\(\) => setMotionCycle[\s\S]*10_000\)/);
  assert.match(logo, /atelier-logo__glyph/);
  assert.match(logo, /atelier-logo__badge-fill/);
  assert.match(logo, /style=\{\{ fill: "#ffffff" \}\}/);
  assert.match(css, /atelier-logo__badge-fill \{\s*fill: var\(--accent\)/);
  assert.match(css, /atelier-logo-mark-settle 10s/);
  assert.match(css, /0%, 19% \{ left: 50%[^\n]*scale\(1\.12\)/);
  assert.match(css, /24%, 100% \{ left: 0[^\n]*scale\(1\)/);
  assert.match(css, /atelier-logo--motion \.atelier-logo__ring/);
  assert.match(css, /\.atelier-logo__monogram \{[\s\S]*?font-size: 30px/);
  assert.match(css, /atelier-logo--wordmark \.atelier-logo__symbol \{\s*transform: translateY\(-2px\)/);
  assert.match(logo, /dy="\.30em"/);
  assert.match(css, /atelier-logo--motion \.atelier-logo__glyph/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(header, /<Logo[\s\S]*?motion/);
  assert.match(footer, /<Logo motion/);
});

test("footer editor manages bilingual columns and links while public footer keeps legacy fallback", () => {
  const editor = read("src/components/admin/FooterManager.tsx");
  const footerModel = read("src/lib/portfolio-page-content.ts");
  const editorial = read("src/components/admin/PortfolioEditorialManager.tsx");
  const footer = read("src/components/layout/Footer.tsx");
  const admin = read("src/components/admin/AdminApp.tsx");
  const layout = read("src/app/[locale]/layout.tsx");

  assert.match(editor, /افزودن ستون/);
  assert.match(editor, /افزودن پیوند/);
  assert.match(editor, /links: column\.links\.filter\(\(_, i\) => i !== linkIndex\)/);
  assert.match(editor, /onChange\(move\(columns, columnIndex/);
  assert.match(editor, /SocialMediaManager/);
  assert.match(footerModel, /wordmark: "Rosy Atelier"/);
  assert.match(footerModel, /splitFooterWordmark/);
  assert.match(footerModel, /source\.wordmark === "Rosy Atelie"/);
  assert.match(editorial, /پیش‌نمایش زندهٔ لوگوموشن فوتر/);
  assert.match(editorial, /footerLogoWords\.name/);
  assert.match(editorial, /متن نمایشی لوگوتایپ فوتر/);
  assert.match(footer, /footerCopy\.columns\s*\?/);
  assert.match(footer, /: legacyColumns/);
  assert.match(admin, /id: "header"[\s\S]*?id: "footer"/);
  assert.match(layout, /settings=\{site\.footerContent\}/);
});
