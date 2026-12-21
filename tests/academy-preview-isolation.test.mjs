import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");

test("the Vite shell uses an isolated provider and read-only enrollment context", () => {
  const app = read("migration/App.tsx");
  assert.match(app, /const previewOnly = !STAGING_API_ENABLED/);
  assert.match(app, /<AppProviders locale="fa" previewOnly=\{previewOnly\}>/);
  assert.match(app, /<EnrollProvider items=\{PREVIEW_CONTENT\.education\} locale="fa" previewOnly=\{previewOnly\}>/);
  assert.ok(app.includes('STAGING_API_ENABLED && /^\\/admin(?:\\/|$)/.test(location.pathname)'));
  assert.match(app, /<AcademyPageView model=\{model\} previewOnly \/>/);
  assert.match(app, /<AcademyDetailView model=\{model\} previewOnly \/>/);
  assert.match(app, /<PagePopups banners=\{PREVIEW_CONTENT\.banners\} locale="fa" \/>/);

  const enroll = read("src/components/academy/EnrollProvider.tsx");
  assert.match(enroll, /if \(previewOnly\) return \{ target: null, href: `\/academy\/\$\{hit\.slug\}` \}/,
    "popup and banner registration CTAs become safe links to details in the preview");

  const providers = read("src/components/providers/AppProviders.tsx");
  assert.match(providers, /if \(previewOnly\) \{\s*setServerUser\(null\);\s*return;/);
  assert.match(providers, /if \(previewOnly\) return \{ ok: false, error: "preview_only" \}/);
  assert.match(providers, /if \(!previewOnly\) fetch\("\/api\/auth\/logout"/);
});

test("academy preview avoids enrollment, live-status, library, and protected video API actions", () => {
  const enroll = read("src/components/academy/EnrollForm.tsx");
  assert.match(enroll, /if \(previewOnly\) \{[\s\S]*Enrollment is disabled in this preview/);
  const live = read("src/components/academy/LiveEventBanner.tsx");
  assert.match(live, /previewOnly \|\| !hasLiveEvent/);
  const library = read("src/components/academy/LibrarySidebar.tsx");
  assert.match(library, /if \(previewOnly\) return;/);
  assert.match(library, /Book access and file delivery are disabled in this preview/);
  const detail = read("src/components/pages/AcademyDetailView.tsx");
  assert.match(detail, /previewOnly=\{previewOnly\}/);
  assert.match(detail, /Video playback is disabled in this preview/);
  const landing = read("src/components/pages/AcademyPageView.tsx");
  assert.match(landing, /previewOnly=\{previewOnly\}/);
  assert.match(landing, /Course video playback is disabled in this preview/);
  assert.match(landing, /<AcademyHeroPreview[^>]*previewOnly=\{previewOnly\}/);
  const hero = read("src/components/academy/AcademyHeroPreview.tsx");
  assert.match(hero, /previewOnly && poster/);
  assert.match(hero, /\{!previewOnly && <>/);
});
