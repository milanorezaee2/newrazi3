import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("migration/App.tsx", "utf8");

test("admin paths remain explicitly unavailable in Vite without mounting admin or auth APIs", () => {
  assert.match(app, /<Route path="\/admin" element=\{<AdminRootPreview \/>} \/>/);
  assert.match(app, /function AdminRootPreview\(\)[\s\S]*navigate\("\/admin\/fa", \{ replace: true \}\)/);
  assert.match(app, /<Route path="\/admin\/\*" element=\{<AdminPreviewNotice \/>} \/>/);
  assert.match(app, /پنل مدیریت در پیش‌نمایش فعال نیست/);
  assert.match(app, /برای امنیت، اطلاعات ورود را در پیش‌نمایش وارد نکنید/);
  assert.match(app, /<Link to="\/portfolio"/);
  assert.doesNotMatch(app, /AdminApp|AdminLogin|\/api\/admin\//,
    "the preview must not expose admin panels or endpoints");
});
