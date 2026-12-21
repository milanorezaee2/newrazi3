import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const migration = readFileSync("supabase/migrations/20261221170000_create_rosie_admin_state.sql", "utf8");
const hardeningMigration = readFileSync("supabase/migrations/20261221180000_restrict_rosie_admin_state.sql", "utf8");
const importer = readFileSync("scripts/migration/import-content-to-supabase.mjs", "utf8");
const verifier = readFileSync("scripts/migration/verify-staging-content.mjs", "utf8");

test("content import shares the server adapter state table and restricts it to trusted server access", () => {
  assert.match(migration, /create table if not exists public\.rosie_admin_state/i);
  assert.match(migration, /state_key text primary key/i);
  assert.match(migration, /state_json jsonb not null/i);
  assert.match(migration, /enable row level security/i);
  assert.match(hardeningMigration, /revoke all on table public\.rosie_admin_state from public, anon, authenticated/i);
  assert.match(hardeningMigration, /grant select, insert, update, delete on table public\.rosie_admin_state to service_role/i);
  assert.match(importer, /from\("rosie_admin_state"\)/);
  assert.match(importer, /state_key: "content"/);
  assert.match(importer, /state_json: \{ etag, data \}/);
  assert.match(verifier, /rest\/v1\/rosie_admin_state/);
  assert.match(verifier, /searchParams\.set\("state_key", "eq\.content"\)/);
  assert.doesNotMatch(importer + verifier, /site_content_store/);
});

test("content importer is dry-run by default, staging-only, and never upserts over existing content", () => {
  assert.match(importer, /process\.argv\.includes\("--apply"\)/);
  assert.match(importer, /SUPABASE_MIGRATION_TARGET !== "staging"/);
  assert.match(importer, /SUPABASE_STAGING_URL/);
  assert.match(importer, /SUPABASE_STAGING_SERVICE_ROLE_KEY/);
  assert.match(importer, /SUPABASE_STAGING_PROJECT_REF/);
  assert.match(importer, /parsedUrl\.hostname !== `\$\{projectRef\}\.supabase\.co`/);
  assert.match(importer, /\.insert\(/);
  assert.doesNotMatch(importer, /\.upsert\(/);

  const result = spawnSync(process.execPath, ["scripts/migration/import-content-to-supabase.mjs", "--source=deploy/content.json"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /"mode": "dry-run"/);
  assert.match(result.stdout, /No Supabase connection was made and no data was written/);
});
