import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Vite dev server returns real redirect status/location and HTTP 404 for invalid dynamic content routes", async () => {
  // Keep this HTTP contract test fully local even when the parent process has staging values.
  const originalApiMode = process.env.VITE_API_MODE;
  const originalContentSource = process.env.VITE_PREVIEW_CONTENT_SOURCE;
  delete process.env.VITE_API_MODE;
  delete process.env.VITE_PREVIEW_CONTENT_SOURCE;
  const server = await createServer({
    configFile: path.join(root, "vite.config.mts"),
    appType: "spa",
    server: { host: "127.0.0.1", port: 0, strictPort: false },
  });
  try {
    await server.listen();
    const address = server.httpServer.address();
    assert.ok(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}`;
    const request = (url) => fetch(new URL(url, base), { redirect: "manual" });

    const rootResponse = await request("/");
    assert.equal(rootResponse.status, 200, "the root page is an internal portfolio rewrite, not a redirect");
    assert.equal((await request("/admin/fa")).status, 200, "the locale-aware admin destination resolves to the protected-entry shell");

    for (const [url, status, location] of [
      ["/fa/portfolio?ref=legacy", 308, "/portfolio?ref=legacy"],
      ["/en/admin?next=%2Fadmin%2Fen", 307, "/admin/en?next=%2Fadmin%2Fen"],
      ["/admin?from=shortcut", 307, "/admin/fa?from=shortcut"],
      ["/portfolio?discipline=botanical&utm_source=old", 301, "/portfolio/category/botanical"],
      ["/contact/old-form?from=bookmark", 301, "/start?from=bookmark"],
    ]) {
      const response = await request(url);
      assert.equal(response.status, status, `${url} has the contracted redirect status`);
      assert.equal(response.headers.get("location"), location, `${url} has the contracted destination`);
    }

    const missing = await request("/portfolio/route-that-does-not-exist");
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get("content-type") ?? "", /text\/html/);
  } finally {
    await server.close();
    if (originalApiMode !== undefined) process.env.VITE_API_MODE = originalApiMode;
    if (originalContentSource !== undefined) process.env.VITE_PREVIEW_CONTENT_SOURCE = originalContentSource;
  }
});
