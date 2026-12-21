import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("migration/App.tsx", "utf8");

test("login and signup routes clearly stay read-only in the Vite preview", () => {
  assert.match(app, /<Route path="\/login" element=\{<AuthPreviewNotice mode="login" \/>} \/>/);
  assert.match(app, /<Route path="\/signup" element=\{<AuthPreviewNotice mode="signup" \/>} \/>/);
  assert.match(app, /برای امنیت، اطلاعات حساب را در این پیش‌نمایش وارد نکنید/);
  assert.match(app, /<Link to="\/academy"/);
  assert.doesNotMatch(app, /AuthForm|GoogleButton|EmailCodeForm|\/api\/auth\//,
    "the preview notice must not mount production authentication controls or endpoints");
});
