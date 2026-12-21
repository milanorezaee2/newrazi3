import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
if (process.env.SUPABASE_MIGRATION_TARGET !== "staging" || process.env.VITE_API_MODE !== "staging" || process.env.VITE_PREVIEW_CONTENT_SOURCE !== "staging") {
  throw new Error("vite_staging_api_smoke_requires_explicit_staging_target");
}

function reservePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("staging_api_port_unavailable"));
      server.close((error) => error ? reject(error) : resolve(address.port));
    });
  });
}

const port = await reservePort();
const child = spawn(process.execPath, [
  path.join(root, "node_modules/vite/bin/vite.js"), "--config", path.join(root, "vite.config.mts"),
  "--host", "127.0.0.1", "--port", String(port), "--strictPort",
], { cwd: root, stdio: "ignore", env: process.env });
const base = `http://127.0.0.1:${port}`;

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error("vite_staging_api_server_exited");
    try {
      const response = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1000) });
      if (response.status === 200) return;
    } catch { /* Wait for the stage-verified Vite server to bind. */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("vite_staging_api_start_timeout");
}

async function getJson(pathname) {
  const response = await fetch(new URL(pathname, base), { method: "GET", cache: "no-store" });
  assert.equal(response.status, 200, `${pathname} should be readable from the staging Vite API`);
  return { response, body: await response.json() };
}

try {
  await waitForServer();
  const health = await getJson("/api/health");
  assert.equal(health.body.ok, true);
  assert.equal(health.body.storage.backend, "supabase");
  assert.equal(health.body.storage.persistent, true);
  assert.ok(health.response.headers.getSetCookie().some((cookie) => cookie.startsWith("ra-csrf=")));

  const session = await getJson("/api/auth/me");
  assert.deepEqual(session.body, { user: null });
  const adminSession = await getJson("/api/admin/session");
  assert.deepEqual(adminSession.body, { user: null });
  console.log("✓ Vite staging API smoke passed: GET-only health/session checks used the verified staging Supabase backend; no writes performed.");
} finally {
  child.kill("SIGTERM");
  await new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", resolve);
    setTimeout(resolve, 3000).unref();
  });
  if (child.exitCode === null) child.kill("SIGKILL");
}
