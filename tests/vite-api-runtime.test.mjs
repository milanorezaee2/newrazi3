import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createServer } from "vite";
import { createViteApiRuntime } from "../scripts/migration/vite-api-runtime.mjs";
import { discoverViteApiRoutes, matchViteApiRoute } from "../scripts/migration/vite-api-routes.mjs";

const projectRoot = process.cwd();

test("Vite discovers the full existing API route table and extracts dynamic params", () => {
  const routes = discoverViteApiRoutes(projectRoot);
  assert.equal(routes.length, 29);
  const match = matchViteApiRoute("/api/academy/videos/video-123", routes);
  assert.equal(match.route.path, "/api/academy/videos/[id]");
  assert.deepEqual(match.params, { id: "video-123" });
  assert.equal(matchViteApiRoute("/api/academy/videos/bad%ZZ", routes).params, null);
  assert.equal(matchViteApiRoute("/api/not-a-real-route", routes), null);
});

test("Vite SSR can resolve every existing API route module", async () => {
  const server = await createServer({
    configFile: `${projectRoot}/vite.config.mts`,
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  try {
    const routes = discoverViteApiRoutes(projectRoot);
    const modules = await Promise.all(routes.map((route) => server.ssrLoadModule(route.module)));
    assert.equal(modules.length, 29);
    for (const [index, routeModule] of modules.entries()) {
      assert.ok(Object.keys(routeModule).some((name) => ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(name)), `${routes[index].path} exports an HTTP method`);
    }
  } finally {
    await server.close();
  }
});

test("the Vite SSR adapter runs an existing API handler with request-scoped cookies and headers", async () => {
  const server = await createServer({
    configFile: `${projectRoot}/vite.config.mts`,
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  try {
    const [compat, contextModule, headersModule, route] = await Promise.all([
      server.ssrLoadModule("/../src/server/next-server-compat.ts"),
      server.ssrLoadModule("/../src/server/request-context.ts"),
      server.ssrLoadModule("/../src/server/next-headers-compat.ts"),
      server.ssrLoadModule("/../src/app/api/auth/me/route.ts"),
    ]);
    const request = new compat.NextRequest("https://stage.example/api/auth/me", {
      headers: { cookie: "test-cookie=hello%20world", "x-test-request": "vite-ssr" },
    });
    const response = await contextModule.runWithRequestContext(request, async () => {
      assert.equal((await headersModule.headers()).get("x-test-request"), "vite-ssr");
      assert.deepEqual((await headersModule.cookies()).get("test-cookie"), { name: "test-cookie", value: "hello world" });
      return route.GET();
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { user: null });

    const cookieResponse = compat.NextResponse.json({ ok: true });
    cookieResponse.cookies.set("safe", "value", { httpOnly: true, path: "/", sameSite: "lax" });
    const setCookie = cookieResponse.headers.getSetCookie();
    assert.equal(setCookie.length, 1);
    assert.match(setCookie[0], /^safe=value; Path=\/; HttpOnly; SameSite=Lax$/);
  } finally {
    await server.close();
  }
});

test("Vite API middleware runs the read-only session endpoint and sets security/CSRF headers", async () => {
  const vite = await createServer({
    configFile: false,
    root: path.join(projectRoot, "migration"),
    appType: "custom",
    server: { host: "127.0.0.1", port: 0, strictPort: false },
    resolve: {
      alias: [
        { find: "@", replacement: path.join(projectRoot, "src") },
        { find: "next/server", replacement: path.join(projectRoot, "src/server/next-server-compat.ts") },
        { find: "next/headers", replacement: path.join(projectRoot, "src/server/next-headers-compat.ts") },
        { find: "server-only", replacement: path.join(projectRoot, "src/server/server-only.ts") },
      ],
    },
    plugins: [createViteApiRuntime({ projectRoot, enabled: true })],
  });
  try {
    await vite.listen();
    const address = vite.httpServer.address();
    assert.ok(address && typeof address !== "string");
    const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/me`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { user: null });
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.ok(response.headers.getSetCookie().some((value) => value.startsWith("ra-csrf=")));
  } finally {
    await vite.close();
  }
});
