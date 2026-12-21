import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");

test("academy section mastheads share the portfolio's ruled bilingual editorial treatment", () => {
  const page = read("src/components/pages/AcademyPageView.tsx");
  const masthead = read("src/components/ui/EditorialSectionHeading.tsx");
  const testimonials = read("src/components/academy/Testimonials.tsx");

  for (const section of ["catalogue", "learn", "curriculum", "videos", "portfolio", "process"]) {
    assert.match(page, new RegExp(`editorialHeading\\("${section}"`), `${section} uses the shared masthead`);
  }
  assert.match(testimonials, /EditorialSectionHeading/);
  assert.match(masthead, /border-b border-border pb-4/);
  assert.match(masthead, /lg:grid-cols-12/);
  assert.match(masthead, /lg:border-s lg:border-border lg:ps-8/);
  assert.match(masthead, /text-\[clamp\(2rem,4\.6vw,4\.25rem\)\]/);
});

test("academy-only course, lesson, video, portfolio and registration content remains live", () => {
  const page = read("src/components/pages/AcademyPageView.tsx");
  const client = read("src/app/[locale]/academy/AcademyClient.tsx");
  assert.match(page, /<AcademyClient/);
  assert.match(page, /featuredLessons\.map/);
  assert.match(page, /<VideoGrid entries=\{galleryEntries\}/);
  assert.match(page, /<PortfolioCard item=\{work\}/);
  assert.match(page, /<Testimonials/);
  assert.match(client, /<EnrollModal/);
  assert.match(client, /setActiveCategory/);
  assert.match(client, /onEnroll=\{setEnrollItem\}/);
});
