import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = readFileSync("vite.config.mts", "utf8");
const routes = readFileSync("migration/vite-http-routes.mjs", "utf8");

test("Vite dev and preview servers fail closed on API paths instead of serving the app shell", () => {
  assert.match(routes, /name: "preview-api-and-route-guard"/);
  assert.match(routes, /configureServer\(server\)/);
  assert.match(routes, /configurePreviewServer\(server\)/);
  assert.equal(routes.split(String.raw`if (/^\/api(?:\/|$)/.test(pathname)) {`).length - 1, 2,
    "only the API namespace is rejected, in both Vite server modes");
  assert.equal((routes.match(/preview_api_disabled/g) ?? []).length, 2);
  assert.equal((routes.match(/res\.statusCode = 404/g) ?? []).length, 4);
  assert.match(config, /plugins: \[createPreviewContentPlugin\(previewSnapshot\), apiRuntime, createPreviewApiBlocker\(\{ projectRoot, previewSnapshot \}\), react\(\), tailwindcss\(\)\]/);
  assert.match(config, /const stagingApiEnabled = configureStagingApiEnvironment\(\)/);
  assert.match(config, /createViteApiRuntime\(\{ projectRoot, enabled: stagingApiEnabled \}\)/);
});
