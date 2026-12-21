import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("migration/App.tsx", "utf8");

test("admin broadcast URL stays a read-only notice in Vite and never mounts broadcast controls", () => {
  assert.match(app, /<Route path="\/academy\/:slug\/broadcast" element=\{<BroadcastPreviewNotice \/>} \/>/);
  assert.match(app, /ابزار پخش زنده در پیش‌نمایش فعال نیست/);
  assert.match(app, /در این پیش‌نمایش هیچ ابزار یا API پخشی اجرا نمی‌شود/);
  assert.match(app, /<Link to=\{`\/academy\/\$\{encodeURIComponent\(slug\)\}`\}/);
  assert.doesNotMatch(app, /WebinarBroadcast|\/api\/webinar\/.*signal/);
});
