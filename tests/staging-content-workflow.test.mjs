import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(".github/workflows/staging-content-migration.yml", "utf8");
const importer = readFileSync("scripts/migration/import-content-to-supabase.mjs", "utf8");
const nextSmoke = readFileSync("scripts/migration/smoke-next-staging.mjs", "utf8");
const casSmoke = readFileSync("scripts/migration/smoke-supabase-cas.mjs", "utf8");
const viteStagingReader = readFileSync("scripts/migration/read-staging-preview-content.mjs", "utf8");
const viteApiSmoke = readFileSync("scripts/migration/smoke-vite-api-staging.mjs", "utf8");
const viteConfig = readFileSync("vite.config.mts", "utf8");

test("staging content migration runs only by dispatch and defaults to a read-only dry run", () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s+(?:push|pull_request|schedule):/m);
  assert.match(workflow, /default: dry-run/);
  assert.match(workflow, /environment: staging/);
  assert.match(workflow, /permissions:\n  contents: read/);
});

test("staging writes are explicit, insert-only, and followed by read-only verification", () => {
  assert.match(workflow, /inputs\.operation == 'import'[\s\S]*?--apply/);
  assert.match(workflow, /inputs\.operation == 'import' \|\| inputs\.operation == 'verify'[\s\S]*?migration:verify:staging/);
  assert.match(workflow, /SUPABASE_STAGING_PROJECT_REF/);
  assert.match(importer, /SUPABASE_STAGING_PROJECT_REF/);
  assert.match(importer, /parsedUrl\.hostname !== `\$\{projectRef\}\.supabase\.co`/);
  assert.match(importer, /\.from\("rosie_admin_state"\)\.insert\(/);
  assert.doesNotMatch(importer, /\.upsert\(/);
});

test("Next.js staging smoke test is read-only and checks the active Supabase backend", () => {
  assert.match(workflow, /- next-smoke/);
  assert.match(workflow, /inputs\.operation == 'next-smoke'[\s\S]*?smoke-next-staging\.mjs/);
  assert.match(nextSmoke, /SUPABASE_TARGET_ENV: "staging"/);
  assert.match(nextSmoke, /storage\?\.backend !== "supabase"/);
  assert.match(nextSmoke, /storage\?\.persistent !== true/);
  assert.match(nextSmoke, /GET-only/);
  assert.doesNotMatch(nextSmoke, /method:\s*["'](?:POST|PUT|PATCH|DELETE)["']/);
});

test("Vite staging smoke builds from the guarded read-only staging content row", () => {
  assert.match(workflow, /- vite-smoke/);
  assert.match(workflow, /inputs\.operation == 'vite-smoke'[\s\S]*?VITE_PREVIEW_CONTENT_SOURCE: staging[\s\S]*?npm run build:vite/);
  assert.match(workflow, /inputs\.operation == 'vite-smoke'[\s\S]*?smoke-vite-preview\.mjs/);
  assert.match(viteStagingReader, /target !== "staging"/);
  assert.match(viteStagingReader, /method: "GET"/);
  assert.doesNotMatch(viteStagingReader, /method: "(?:POST|PUT|PATCH|DELETE)"/);
});

test("Vite API handlers are enabled only for explicit host-verified staging and have a GET-only smoke", () => {
  assert.match(viteConfig, /mode !== "staging"/);
  assert.match(viteConfig, /VITE_API_MODE/);
  assert.match(viteConfig, /process\.env\.SUPABASE_URL = staging\.url/);
  assert.match(viteConfig, /createViteApiRuntime\(\{ projectRoot, enabled: stagingApiEnabled \}\)/);
  assert.match(workflow, /- vite-api-smoke/);
  assert.match(workflow, /inputs\.operation == 'vite-api-smoke'[\s\S]*?STAGING_AUTH_SECRET=%s[\s\S]*?openssl rand -hex 32[\s\S]*?api-smoke@local\.invalid/);
  assert.match(workflow, /inputs\.operation == 'vite-api-smoke'[\s\S]*?VITE_API_MODE: staging[\s\S]*?smoke-vite-api-staging\.mjs/);
  assert.match(viteApiSmoke, /SUPABASE_MIGRATION_TARGET !== "staging"/);
  assert.match(viteApiSmoke, /method: "GET"/);
  assert.doesNotMatch(viteApiSmoke, /method:\s*["'](?:POST|PUT|PATCH|DELETE)["']/);
});

test("CAS concurrency smoke uses a unique staging-only probe and always cleans it up", () => {
  assert.match(workflow, /- cas-smoke/);
  assert.match(workflow, /inputs\.operation == 'cas-smoke'[\s\S]*?smoke-supabase-cas\.mjs/);
  assert.match(casSmoke, /SUPABASE_MIGRATION_TARGET !== "staging"/);
  assert.match(casSmoke, /migration_cas_probe_\$\{randomUUID\(\)/);
  assert.match(casSmoke, /Promise\.all\(candidates\.map/);
  assert.match(casSmoke, /finally[\s\S]*request\("DELETE"/);
  assert.match(casSmoke, /winners\.length !== 1/);
});
