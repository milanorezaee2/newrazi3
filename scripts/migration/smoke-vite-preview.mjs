import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const manifestPath = path.join(root, "dist/migration/.prerender-manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
assert.ok(Array.isArray(manifest.routes) && manifest.routes.includes("/academy"), "Vite prerender route manifest is missing");

function reservePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("preview_port_unavailable"));
      server.close((error) => error ? reject(error) : resolve(address.port));
    });
  });
}

const port = await reservePort();
const child = spawn(process.execPath, [
  path.join(root, "node_modules/vite/bin/vite.js"), "preview", "--config", path.join(root, "vite.config.mts"),
  "--host", "127.0.0.1", "--port", String(port), "--strictPort",
], { cwd: root, stdio: "ignore", env: process.env });
const base = `http://127.0.0.1:${port}`;

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error("vite_preview_exited");
    try {
      const response = await fetch(base, { signal: AbortSignal.timeout(1000) });
      if (response.status === 200) return;
    } catch { /* Wait for Vite to bind its temporary local port. */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("vite_preview_start_timeout");
}

async function checkPage(route, expectedText) {
  const response = await fetch(new URL(route, base));
  assert.equal(response.status, 200, `${route} should prerender with HTTP 200`);
  const html = await response.text();
  assert.match(html, /<div id="root">[\s\S]+<\/div>/, `${route} should include server-rendered React markup`);
  assert.match(html, /name="robots" content="noindex, nofollow"/, `${route} must remain noindex in staging`);
  assert.match(html, /rel="canonical"/, `${route} should include canonical metadata in initial HTML`);
  if (expectedText) assert.ok(html.includes(expectedText), `${route} should contain its rendered page content`);
  assert.doesNotMatch(html, /SUPABASE_STAGING_SERVICE_ROLE_KEY|test-only-secret/);
  return html;
}

try {
  await waitForServer();
  await checkPage("/", "پورتفولیو");
  await checkPage("/portfolio", "پورتفولیو");
  await checkPage("/academy", "آکادمی");
  await checkPage("/start", "شروع همکاری");
  await checkPage("/login", "ورود در پیش‌نمایش فعال نیست");
  await checkPage("/signup", "ثبت‌نام در پیش‌نمایش فعال نیست");
  for (const route of ["/admin/fa", "/admin/en", "/admin/fa/login", "/admin/en/login"]) {
    await checkPage(route, "پنل مدیریت در پیش‌نمایش فعال نیست");
  }

  const portfolioCategoryRoute = manifest.routes.find((route) => route.startsWith("/portfolio/category/"));
  if (portfolioCategoryRoute) {
    const html = await checkPage(portfolioCategoryRoute);
    assert.match(html, /aria-label="Breadcrumb"/);
    assert.match(html, /"@type":"CollectionPage"/);
  }
  const academyCategoryRoute = manifest.routes.find((route) => route.startsWith("/academy/category/"));
  if (academyCategoryRoute) {
    const html = await checkPage(academyCategoryRoute);
    assert.match(html, /aria-label="Breadcrumb"/);
    assert.match(html, /"@type":"CollectionPage"/);
  }

  const adminRoot = await fetch(new URL("/admin?from=smoke", base), { redirect: "manual" });
  assert.equal(adminRoot.status, 307);
  assert.equal(adminRoot.headers.get("location"), "/admin/fa?from=smoke");

  const legacyLocale = await fetch(new URL("/fa/portfolio?ref=smoke", base), { redirect: "manual" });
  assert.equal(legacyLocale.status, 308);
  assert.equal(legacyLocale.headers.get("location"), "/portfolio?ref=smoke");
  const courseRoute = manifest.routes.find((route) => /^\/academy\/[^/]+$/.test(route));
  if (courseRoute) await checkPage(courseRoute);

  const apiResponse = await fetch(new URL("/api/auth/me", base));
  assert.equal(apiResponse.status, 404, "Vite must not proxy or serve production-facing APIs");
  assert.deepEqual(await apiResponse.json(), { error: "preview_api_disabled" });

  const unknownRoute = await fetch(new URL("/portfolio/route-that-does-not-exist", base));
  assert.equal(unknownRoute.status, 404);
  assert.match(await unknownRoute.text(), /این صفحه پیدا نشد/);
  console.log(`✓ Vite staging read-only smoke passed (${manifest.routes.length} prerendered routes; no API writes or production calls).`);
} finally {
  child.kill("SIGTERM");
  await new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", resolve);
    setTimeout(resolve, 3000).unref();
  });
  if (child.exitCode === null) child.kill("SIGKILL");
}
