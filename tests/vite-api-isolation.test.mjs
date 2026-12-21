import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = readFileSync("vite.config.mts", "utf8");

test("Vite dev and preview servers fail closed on API paths instead of serving the app shell", () => {
  assert.match(config, /name: "preview-api-blocker"/);
  assert.match(config, /configureServer\(server: import\("vite"\)\.ViteDevServer\)/);
  assert.match(config, /configurePreviewServer\(server: import\("vite"\)\.PreviewServer\)/);
  assert.equal(config.split(String.raw`if (/^\/api(?:\/|$)/.test(pathname)) {`).length - 1, 2,
    "only the API namespace is rejected, in both Vite server modes");
  assert.equal((config.match(/preview_api_disabled/g) ?? []).length, 2);
  assert.equal((config.match(/res\.statusCode = 404/g) ?? []).length, 4);
  assert.match(config, /plugins: \[createPreviewContentPlugin\(previewSnapshot\), apiRuntime, createPreviewApiBlocker\(previewSnapshot\), react\(\), tailwindcss\(\)\]/);
  assert.match(config, /const stagingApiEnabled = configureStagingApiEnvironment\(\)/);
  assert.match(config, /createViteApiRuntime\(\{ projectRoot, enabled: stagingApiEnabled \}\)/);
});
