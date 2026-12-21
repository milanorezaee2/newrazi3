import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync("src/lib/academy/live-model.ts", "utf8");
const exports = {};
const helpers = {
  effectiveLiveStatus: (event) => event?.status ?? null,
  hasGrantedReservation: (reservations, slug, session) => Boolean(session && (session.role === "admin" || reservations.some((item) => item.eventSlug === slug && item.status !== "cancelled" && item.accessGranted === true && (item.userId === session.id || item.email.trim().toLowerCase() === session.email.trim().toLowerCase())))),
  isFreePrice: (price) => !price || (price.fa <= 0 && price.en <= 0),
  safeExternalHttpsUrl: (value) => {
    try { return new URL(value).protocol === "https:" ? new URL(value) : null; } catch { return null; }
  },
};
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
new Function("require", "exports", compiled)((id) => {
  if (id === "@/lib/academy-live") return helpers;
  if (id === "@/lib/utils") return { t: (value, locale) => value?.[locale] ?? value?.fa ?? "" };
  throw new Error(`Unexpected import in live model test: ${id}`);
}, exports);
const { createAcademyLiveModel } = exports;
const localized = (fa, en = fa) => ({ fa, en });
const eventItem = (overrides = {}) => ({
  slug: "studio-webinar",
  title: localized("وبینار طراحی", "Design webinar"),
  image: "/images/education/e04.jpg",
  type: "webinar",
  price: { fa: 0, en: 0 },
  liveEvent: { status: "live", isOnline: true, startsAt: "2026-12-18T12:00:00Z", durationMin: 60, capacity: 100, webinarStream: { source: "external", hlsUrl: "https://media.example/live.m3u8" } },
  ...overrides,
});

const model = (item, reservations = [], session = null) => createAcademyLiveModel({ locale: "fa", item, reservations, session });

test("live event access preserves every safety gate before a viewer is returned", () => {
  assert.equal(model(eventItem({ liveEvent: undefined })).kind, "notice");
  assert.match(model(eventItem({ liveEvent: { status: "ended", isOnline: true } })).message, /به پایان رسیده/);
  assert.match(model(eventItem({ liveEvent: { status: "cancelled", isOnline: true } })).message, /لغو شده/);
  assert.match(model(eventItem({ price: { fa: 500, en: 10 } })).message, /رویداد پولی/);
  assert.equal(model(eventItem({ liveEvent: { status: "live", isOnline: false } })).kind, "notice");
});

test("paid live events require a granted reservation and an authenticated identity", () => {
  const paid = eventItem({ price: { fa: 500, en: 10 } });
  const session = { id: "user-1", role: "user", name: "A visitor", email: "visitor@example.test" };
  const reservation = { eventSlug: paid.slug, status: "reserved", accessGranted: true, userId: session.id, email: session.email };
  assert.equal(model(paid, [reservation], null).kind, "notice");
  const authorized = model(paid, [reservation], session);
  assert.equal(authorized.kind, "viewer");
  assert.equal(authorized.viewer.prefillName, "A visitor");
  assert.equal(authorized.viewer.prefillEmail, "visitor@example.test");
  assert.equal(model(paid, [{ ...reservation, status: "cancelled" }], session).kind, "notice");
});

test("external streams are validated and only an entitlement-checked same-origin HLS path is returned", () => {
  const invalid = model(eventItem({ liveEvent: { status: "live", isOnline: true, webinarStream: { source: "external", hlsUrl: "http://insecure.example/live.m3u8" } } }));
  assert.equal(invalid.kind, "notice");
  const ready = model(eventItem());
  assert.equal(ready.kind, "viewer");
  assert.equal(ready.viewer.hlsUrl, "/api/webinar/studio-webinar/stream");
  assert.ok(!JSON.stringify(ready).includes("media.example"));
});

test("Vite routes the live URL but refuses to mount realtime APIs in its read-only preview", () => {
  const app = fs.readFileSync("migration/App.tsx", "utf8");
  const view = fs.readFileSync("src/components/pages/AcademyLivePreviewView.tsx", "utf8");
  assert.match(app, /Route path="\/academy\/:slug\/live"/);
  assert.match(app, /<AcademyLivePreviewView model=\{model\} \/>/);
  assert.match(view, /after the realtime APIs are migrated safely/);
  assert.doesNotMatch(view, /import .*WebinarViewer|<WebinarViewer/);
});
