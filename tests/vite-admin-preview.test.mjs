import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("migration/App.tsx", "utf8");

test("admin UI stays blocked by default and is mounted only in the explicit staging API mode", () => {
  assert.match(app, /<Route path="\/admin" element=\{<AdminRootPreview \/>} \/>/);
  assert.match(app, /function AdminRootPreview\(\)[\s\S]*navigate\("\/admin\/fa", \{ replace: true \}\)/);
  assert.match(app, /<Route path="\/admin\/\*" element=\{<AdminPreviewNotice \/>} \/>/);
  assert.match(app, /پنل مدیریت در پیش‌نمایش فعال نیست/);
  assert.match(app, /برای امنیت، اطلاعات ورود را در پیش‌نمایش وارد نکنید/);
  assert.match(app, /<Link to="\/portfolio"/);
  assert.match(app, /const AdminApp = lazy\(/);
  assert.match(app, /function StagingAdminRoutes\([\s\S]*<AdminApp loginDisabled=\{false\} \/>/);
  assert.match(app, /if \(STAGING_API_ENABLED && \/\^\\\/admin\(\?:\\\/\|\$\)\/\.test\(location\.pathname\)\)/,
    "admin panels are mounted only in the gated staging server mode");
  assert.match(app, /const previewOnly = !STAGING_API_ENABLED/);
});
