import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";

const script = path.resolve("scripts/migration/verify-staging-content.mjs");
const source = "deploy/content.json";
const parsed = JSON.parse(readFileSync(source, "utf8"));
const expectedData = parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
const expectedEtag = createHash("sha1").update(JSON.stringify(expectedData, null, 2)).digest("hex").slice(0, 16);

function executeAgainst(row) {
  return new Promise((resolve, reject) => {
    const server = createServer((request, response) => {
      assert.equal(request.method, "GET", "the parity verifier must never write");
      assert.match(request.url, /^\/rest\/v1\/rosie_admin_state\?state_key=eq\.content&select=state_key%2Cetag%2Cstate_json$/);
      assert.equal(request.headers.apikey, "local-test-key");
      assert.equal(request.headers.authorization, "Bearer local-test-key");
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify([row]));
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const child = spawn(process.execPath, [script, `--source=${source}`], {
        env: {
          ...process.env,
          SUPABASE_MIGRATION_TARGET: "staging",
          SUPABASE_STAGING_URL: `http://127.0.0.1:${address.port}`,
          SUPABASE_STAGING_SERVICE_ROLE_KEY: "local-test-key",
          SUPABASE_URL: "",
          NEXT_PUBLIC_SUPABASE_URL: "",
        },
      });
      let stdout = "";
      let stderr = "";
      child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
      child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
      child.once("error", (error) => { server.close(); reject(error); });
      child.once("close", (status) => server.close(() => resolve({ status, stdout, stderr })));
    });
  });
}

test("staging parity verifier is read-only and accepts an exact row from a local test server", async () => {
  const result = await executeAgainst({ state_key: "content", etag: expectedEtag, state_json: { etag: expectedEtag, data: expectedData } });
  assert.equal(result.status, 0, result.stderr);
  const summary = JSON.parse(result.stdout);
  assert.equal(summary.mode, "read-only staging parity check");
  assert.equal(summary.exactDataMatch, true);
  assert.equal(summary.etagMatches, true);
  assert.equal(summary.writesPerformed, 0);
  assert.ok(!result.stdout.includes("local-test-key"));
});

test("staging parity verifier fails safely on content mismatch without printing content values", async () => {
  const changed = { ...expectedData, __testMismatch: "must-not-be-logged" };
  const result = await executeAgainst({ state_key: "content", etag: "wrong-etag", state_json: { etag: "wrong-etag", data: changed } });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /etagMatches/);
  assert.match(result.stderr, /differencePaths/);
  assert.ok(!result.stderr.includes("must-not-be-logged"));
  assert.ok(!result.stderr.includes("local-test-key"));
});

test("staging verifier refuses to run without explicit staging configuration and source", () => {
  const result = spawnSync(process.execPath, [script, `--source=${source}`], {
    encoding: "utf8",
    env: { ...process.env, SUPABASE_MIGRATION_TARGET: "", SUPABASE_STAGING_URL: "", SUPABASE_STAGING_SERVICE_ROLE_KEY: "" },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /reads are restricted to a dedicated staging project/);
  assert.ok(!result.stderr.includes("local-test-key"));
  const verifier = readFileSync(script, "utf8");
  assert.match(verifier, /method: "GET"/);
  assert.doesNotMatch(verifier, /method: "POST"|\.insert\(|\.upsert\(/);
});
