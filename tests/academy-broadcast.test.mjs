import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

function load(file, require = () => { throw new Error("unexpected import"); }) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function("exports", "require", code)(exports, require);
  return exports;
}
const profile = load("src/lib/artist/public-profile.ts");
const { isSavedEvent } = load("src/lib/academy/broadcast-ready.ts", (name) => {
  if (name === "@/lib/artist/public-profile") return profile;
  throw new Error(name);
});
const event = { id: "one", slug: "workshop", type: "workshop", authorId: "artist", title: { fa: "عنوان", en: "" }, liveEvent: { isOnline: true, status: "scheduled", startsAt: "", durationMin: 90, webinarStream: { source: "camera" } } };
const site = (education = [event], artists = [{ id: "artist", status: "approved" }]) => ({ artists, education, patterns: [], products: [], portfolios: [], stories: [] });

test("only the unchanged server-confirmed event enables links", () => {
  assert.equal(isSavedEvent(event, null), false);
  assert.equal(isSavedEvent(event, site([])), false);
  assert.equal(isSavedEvent(event, site()), true);
  assert.equal(isSavedEvent({ ...event, slug: "new-slug" }, site()), false);
  assert.equal(isSavedEvent({ ...event, title: { fa: "ویرایش", en: "" } }, site()), false);
  assert.equal(isSavedEvent({ ...event, liveEvent: { ...event.liveEvent, isOnline: false } }, site()), false);
  assert.equal(isSavedEvent(event, site([event], [{ id: "artist", status: "pending_review" }])), false);
  assert.equal(isSavedEvent({ ...event, slug: "unsafe/slug" }, site()), false);
  assert.equal(isSavedEvent(event, site([{ ...event, id: "other" }, event])), false);
});

test("room preparation uses the conditional server save and does not assume a local draft is saved", () => {
  const admin = fs.readFileSync("src/components/admin/AdminApp.tsx", "utf8");
  const manager = fs.readFileSync("src/components/admin/AcademyManager.tsx", "utf8");
  const api = fs.readFileSync("src/app/api/admin/content/route.ts", "utf8");
  assert.match(admin, /const savedSnapshot = dataRef\.current/);
  assert.match(admin, /"If-Match":/);
  assert.match(admin, /setContentEtag\(response\.etag\)/);
  assert.match(admin, /body: JSON\.stringify\(savedSnapshot\)/);
  assert.match(api, /ok: true, data: safeBody/);
  assert.match(manager, /onSave\(next, false\);\s*try\s*\{\s*await saveToServer\(\)/);
  assert.match(manager, /isSavedEvent\(form, persistedData\)/);
  assert.doesNotMatch(manager, /saved=\{!isNew\}/);
});

test("broadcast returns unauthenticated administrators through the restricted admin login", () => {
  const page = fs.readFileSync("src/app/[locale]/academy/[slug]/broadcast/page.tsx", "utf8");
  const login = fs.readFileSync("src/app/admin/[locale]/login/page.tsx", "utf8");
  assert.match(page, /\/admin\/\$\{locale\}\/login\?next=/);
  assert.match(login, /target\.origin !== window\.location\.origin/);
  assert.match(login, /inAdmin && !inBroadcast/);
});
