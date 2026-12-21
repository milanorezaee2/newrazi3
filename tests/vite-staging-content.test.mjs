import { test } from "node:test";
import assert from "node:assert/strict";
import { readStagingPreviewContent } from "../scripts/migration/read-staging-preview-content.mjs";

const env = {
  SUPABASE_MIGRATION_TARGET: "staging",
  SUPABASE_STAGING_PROJECT_REF: "stagingref",
  SUPABASE_STAGING_URL: "https://stagingref.supabase.co",
  SUPABASE_STAGING_SERVICE_ROLE_KEY: "test-only-secret",
};

test("Vite staging content read is host-gated, read-only, and projects only public fields", async () => {
  let called = false;
  const result = await readStagingPreviewContent({
    env,
    fetchImpl: async (input, init) => {
      called = true;
      const url = new URL(input);
      assert.equal(url.origin, "https://stagingref.supabase.co");
      assert.equal(url.pathname, "/rest/v1/rosie_admin_state");
      assert.equal(url.searchParams.get("state_key"), "eq.content");
      assert.equal(url.searchParams.get("select"), "state_json");
      assert.equal(init.method, "GET");
      assert.equal(init.cache, "no-store");
      assert.equal(init.headers.authorization, "Bearer test-only-secret");
      return {
        ok: true,
        json: async () => [{ state_json: { data: {
          portfolios: [{ slug: "public-work", showcase: "site", title: { fa: "Public" }, storageKey: "private-object-key" }],
          education: [{ slug: "public-course", type: "course", webinarStream: { token: "hidden" } }],
          library: [{ id: "book-1", published: true, storageKey: "private-file-key" }],
        } } }],
      };
    },
  });
  assert.equal(called, true);
  assert.equal(result.portfolios[0].slug, "public-work");
  assert.equal(result.portfolios[0].storageKey, undefined);
  assert.equal(result.education[0].webinarStream, undefined);
  assert.equal(result.library[0].storageKey, "preview-file-available");
  assert.doesNotMatch(JSON.stringify(result), /private-object-key|private-file-key|test-only-secret|hidden/);
});

test("Vite staging content rejects missing or production targets before any request", async () => {
  let requests = 0;
  const fetchImpl = async () => { requests += 1; throw new Error("unexpected_network_request"); };
  await assert.rejects(readStagingPreviewContent({ env: { ...env, SUPABASE_MIGRATION_TARGET: "production" }, fetchImpl }), /configuration_required/);
  await assert.rejects(readStagingPreviewContent({ env: { ...env, SUPABASE_STAGING_URL: "https://productionref.supabase.co" }, fetchImpl }), /target_mismatch/);
  await assert.rejects(readStagingPreviewContent({ env: { ...env, SUPABASE_STAGING_URL: "http://stagingref.supabase.co" }, fetchImpl }), /target_mismatch/);
  assert.equal(requests, 0);
});

test("Vite staging content read fails closed when the staging row is absent", async () => {
  await assert.rejects(readStagingPreviewContent({
    env,
    fetchImpl: async () => ({ ok: true, json: async () => [] }),
  }), /staging_content_row_missing/);
});
