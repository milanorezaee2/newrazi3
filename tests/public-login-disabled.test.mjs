import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");

test("public header retains a visible but disabled sign-in control", () => {
  const header = read("src/components/layout/Header.tsx");
  assert.match(header, /headerCopy\.showLogin \? \([\s\S]*?disabled[\s\S]*?aria-label=\{headerCopy\.loginLabel\[locale\]\}[\s\S]*?aria-disabled="true"/);
  assert.match(header, /settings\.showLogin \? \([\s\S]*?<button type="button" disabled aria-disabled="true"/);
  assert.match(header, /user \? \([\s\S]*?<Link onClick=\{onClose\} href=\{portfolioContentHref\(locale, settings\.accountHref, "\/academy"\)\}/);
  assert.doesNotMatch(header, /href=\{href\(locale, "\/login"\)\}/);
});

test("admin bypass is opt-in and is always disabled in production", () => {
  const access = read("src/lib/admin-access.ts");
  const auth = read("src/lib/auth.ts");
  const adminPage = read("src/app/admin/[locale]/page.tsx");
  const middleware = read("src/middleware.ts");
  const config = read("next.config.ts");

  assert.match(access, /process\.env\.NODE_ENV !== "production" && process\.env\.ROSIE_ADMIN_BYPASS === "1"/);
  assert.match(auth, /return ADMIN_LOGIN_DISABLED \? TEMPORARY_ADMIN_SESSION : null/);
  assert.match(adminPage, /<AdminApp loginDisabled=\{ADMIN_LOGIN_DISABLED\} \/>/);
  assert.match(middleware, /if \(ADMIN_LOGIN_DISABLED\)/);
  assert.match(middleware, /if \(!session \|\| session\.role !== "admin"\)/);
  assert.ok(config.includes('source: "/admin", destination: "/admin/fa"'));
  assert.ok(config.includes('source: "/fa/admin", destination: "/admin/fa"'));
  assert.doesNotMatch(middleware, /ADMIN_PANEL_DISABLED|publicUrl\.pathname = "\/academy"/);
});

test("the public academy itself does not require a login", () => {
  const academy = read("src/app/[locale]/academy/page.tsx");
  assert.match(academy, /export const dynamic = "force-dynamic"/);
  assert.doesNotMatch(academy, /redirect\([^\n]*login/);
});
