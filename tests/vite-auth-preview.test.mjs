import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("migration/App.tsx", "utf8");

test("login and signup remain read-only by default and mount only in explicit staging API mode", () => {
  assert.match(app, /<Route path="\/login" element=\{STAGING_API_ENABLED \? <StagingAuthPage mode="login" \/> : <AuthPreviewNotice mode="login" \/>} \/>/);
  assert.match(app, /<Route path="\/signup" element=\{STAGING_API_ENABLED \? <StagingAuthPage mode="signup" \/> : <AuthPreviewNotice mode="signup" \/>} \/>/);
  assert.match(app, /const STAGING_API_ENABLED = import\.meta\.env\.DEV && import\.meta\.env\.VITE_API_MODE === "staging"/);
  assert.match(app, /برای امنیت، اطلاعات حساب را در این پیش‌نمایش وارد نکنید/);
  assert.match(app, /<Link to="\/academy"/);
  assert.doesNotMatch(app, /AuthForm|GoogleButton|EmailCodeForm|\/api\/auth\//,
    "the preview notice must not mount production authentication controls or endpoints");
});
