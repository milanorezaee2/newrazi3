import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const migration = readFileSync("supabase/migrations/202612180001_site_content_store.sql", "utf8");
const importer = readFileSync("scripts/migration/import-content-to-supabase.mjs", "utf8");

test("the first Supabase schema keeps the full content document private and supports atomic ETag writes", () => {
  assert.match(migration, /data jsonb not null/);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.site_content_store from public, anon, authenticated/i);
  assert.match(migration, /grant select, insert, update, delete on table public\.site_content_store to service_role/i);
  assert.match(migration, /compare_and_set_site_content/);
  assert.match(migration, /for update/i);
  assert.match(migration, /revoke all on function .* from public, anon, authenticated/i);
});

test("content importer is dry-run by default, staging-only, and never upserts over existing content", () => {
  assert.match(importer, /process\.argv\.includes\("--apply"\)/);
  assert.match(importer, /SUPABASE_MIGRATION_TARGET !== "staging"/);
  assert.match(importer, /SUPABASE_STAGING_URL/);
  assert.match(importer, /SUPABASE_STAGING_SERVICE_ROLE_KEY/);
  assert.match(importer, /\.insert\(/);
  assert.doesNotMatch(importer, /\.upsert\(/);

  const result = spawnSync(process.execPath, ["scripts/migration/import-content-to-supabase.mjs", "--source=deploy/content.json"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /"mode": "dry-run"/);
  assert.match(result.stdout, /No Supabase connection was made and no data was written/);
});
