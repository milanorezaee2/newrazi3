import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("Supabase adapter requires explicit staging target and project host gate", () => {
  const source = read("src/lib/data/supabase-state.ts");
  assert.match(source, /target !== "staging"/);
  assert.match(source, /SUPABASE_STAGING_PROJECT_REF/);
  assert.match(source, /parsed\.hostname !== `\$\{stagingProjectRef\}\.supabase\.co`/);
  assert.match(source, /parsed\.protocol !== "https:"/);
});

test("an empty Supabase content store fails closed and never imports legacy data during reads", () => {
  const source = read("src/lib/data/store.ts");
  const contentRead = source.slice(source.indexOf("export async function getContentWithEtag"), source.indexOf("export async function getContent()"));
  assert.match(contentRead, /if \(!remote\)[\s\S]*throw new Error\("supabase_content_not_imported"\)/);
  assert.doesNotMatch(contentRead, /redis\.read\(|file\.read\(|supabase\.compareAndSet\(/);
  assert.match(source, /const previousEtag = raw \? storedEtag\(raw\) : null/);
});

test("Supabase mutations re-apply changes against the latest row after CAS conflicts", () => {
  const users = read("src/lib/data/users.ts");
  const reservations = read("src/lib/data/reservations.ts");
  const adapter = read("src/lib/data/supabase-state.ts");

  assert.match(users, /for \(let attempt = 0; attempt < 12; attempt \+= 1\)/);
  assert.match(users, /const versioned = await supabaseState\.readVersioned\("users"\)/);
  assert.match(users, /const outcome = mutate\(current\)/);
  assert.match(users, /versioned\.etag,[\s\S]*JSON\.stringify\(outcome\.next\)/);
  assert.match(users, /await mutateAllUsers\(\(current\) =>/);

  assert.match(reservations, /for \(let attempt = 0; attempt < 12; attempt \+= 1\)/);
  assert.match(reservations, /const versioned = await supabaseState\.readVersioned\("reservations"\)/);
  assert.match(reservations, /const outcome = mutate\(current\)/);
  assert.match(reservations, /versioned\.etag,[\s\S]*JSON\.stringify\(outcome\.next\)/);
  assert.match(reservations, /if \(supabaseStateEnabled\(\)\) \{[\s\S]*?return mutateSupabaseReservations/);
  const create = reservations.slice(reservations.indexOf("export async function createReservation"));
  assert.ok(create.indexOf("if (supabaseStateEnabled())") < create.indexOf("if (redisEnabled())"));

  // JSONB can reorder object keys, so the CAS filter must use the ETag persisted
  // in the row rather than recomputing it from the decoded payload.
  assert.match(adapter, /readVersioned\(key: string\): Promise<\{ json: string; etag: string \} \| null>/);
  assert.match(adapter, /json: serialize\(row\.state_json\), etag: row\.etag/);
});
