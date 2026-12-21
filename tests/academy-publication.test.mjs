import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync("src/lib/academy/publication.ts", "utf8");
const exports = {};
new Function(
  "exports",
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
)(exports);
const { isPublishedEducation, publicEducationItems } = exports;

const records = [
  { id: "legacy" },
  { id: "published", draftStatus: "published" },
  { id: "draft", draftStatus: "draft" },
  { id: "pending", draftStatus: "pending_review" },
  { id: "rejected", draftStatus: "rejected" },
];

test("legacy and explicitly published academy records remain public", () => {
  assert.equal(isPublishedEducation(records[0]), true);
  assert.equal(isPublishedEducation(records[1]), true);
});

test("draft, pending-review, and rejected academy records are excluded", () => {
  for (const item of records.slice(2)) assert.equal(isPublishedEducation(item), false);
  assert.deepEqual(publicEducationItems(records).map((item) => item.id), ["legacy", "published"]);
});

test("public academy surfaces consistently apply the publication filter", () => {
  const checks = [
    ["src/lib/academy/page-model.ts", /publicEducationItems\(site\.education\)/],
    ["src/app/[locale]/academy/[slug]/page.tsx", /isPublishedEducation/],
    ["src/app/[locale]/academy/[slug]/live/page.tsx", /isPublishedEducation/],
    ["src/app/sitemap.ts", /publicEducationItems\(content\.education\)/],
    ["src/app/api/academy/enroll/route.ts", /isPublishedEducation/],
    ["src/app/api/academy/videos/[id]/route.ts", /isPublishedEducation/],
    ["src/app/api/webinar/[slug]/stream/route.ts", /isPublishedEducation/],
    ["src/app/api/webinar/[slug]/signal/route.ts", /isPublishedEducation/],
    ["src/lib/academy/overview.ts", /publicEducationItems\(site\.education\)/],
    ["src/lib/data/enrich.ts", /publicEducationItems\(site\.education\)/],
  ];
  for (const [file, pattern] of checks) assert.match(fs.readFileSync(file, "utf8"), pattern, file);
});

test("the academy catalogue is a sidebar that indexes the content column", () => {
  const client = fs.readFileSync("src/app/[locale]/academy/AcademyClient.tsx", "utf8");
  /* A real sidebar, not a pill row: an aside that sticks beside the content. */
  assert.match(client, /<aside className="lg:sticky/);
  assert.match(client, /lg:grid-cols-\[248px_minmax\(0,1fr\)\]/);
  assert.match(client, /<nav aria-label=/);
  /* Every tab is listed with its own count, and the categories sit under them. */
  assert.match(client, /const countFor = \(key: Tab\)/);
  assert.match(client, /tabs\.map\(\(tab\) => \{/);
  assert.match(client, /categories\.map\(\(c\) => \(/);
  /* The old horizontal filter bar is gone. */
  assert.doesNotMatch(client, /Sticky filter bar/);
  assert.doesNotMatch(client, /no-scrollbar/);
  /* Content shows what is selected and how it is ordered. */
  assert.match(client, /<main className="min-w-0">/);
  assert.match(client, /aria-label=\{isFA \? "ترتیب"/);
  /* The categories row above the page is folded in: only one index exists. */
  const page = fs.readFileSync("src/components/pages/AcademyPageView.tsx", "utf8");
  assert.doesNotMatch(page, /Categories strip/);
  assert.doesNotMatch(page, /no-scrollbar/);
  assert.match(page, /showCategories=\{show\("categories"\)\}/);
});

test("the academy panel indexes its sections in a sidebar, not a top row", () => {
  const manager = fs.readFileSync("src/components/admin/AcademyManager.tsx", "utf8");
  assert.match(manager, /lg:grid-cols-\[232px_minmax\(0,1fr\)\]/);
  /* The sections live in the shared vertical tab rail — the same component
     used by intake, portfolios and banners — not in a top strip. */
  assert.match(manager, /<TabRail/);
  assert.match(manager, /label="بخش‌های آکادمی"/);
  /* Every panel tab, with its count, is a row of that rail. */
  assert.match(manager, /PANEL_TABS\.map\(\(tab\) => \(\{/);
  assert.match(manager, /<section className="min-w-0">/);
  /* The horizontal underline indicator and its absolute line are gone. */
  assert.doesNotMatch(manager, /absolute -bottom-\[5px\]/);
  assert.doesNotMatch(manager, /ناوبری بخش‌ها: نوار افقی/);
});
