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

test("Supabase user and reservation reads never import legacy files or Redis", () => {
  const users = read("src/lib/data/users.ts");
  const reservations = read("src/lib/data/reservations.ts");
  const userRead = users.slice(users.indexOf("export async function getAllUsers"), users.indexOf("export async function saveAllUsers"));
  const reservationRead = reservations.slice(reservations.indexOf("async function read()"), reservations.indexOf("async function mutateSupabaseReservations"));
  const userSupabaseRead = userRead.slice(userRead.indexOf("if (supabaseStateEnabled())"), userRead.indexOf("if (redisEnabled())"));
  const reservationSupabaseRead = reservationRead.slice(reservationRead.indexOf("if (supabaseStateEnabled())"), reservationRead.indexOf("else if (redisEnabled())"));

  assert.match(userSupabaseRead, /const raw = await supabaseState\.read\("users"\);[\s\S]*if \(raw === null\) return \[\]/);
  assert.doesNotMatch(userSupabaseRead, /redisCmd\(|fs\.readFile\(|compareAndSet/);
  assert.match(reservationSupabaseRead, /raw = await supabaseState\.read\("reservations"\);[\s\S]*if \(raw === null\) return \[\]/);
  assert.doesNotMatch(reservationSupabaseRead, /redisCmd\(|fs\.readFile\(|compareAndSet/);
});

test("empty Supabase user and reservation stores initialize only inside explicit mutations", () => {
  const users = read("src/lib/data/users.ts");
  const reservations = read("src/lib/data/reservations.ts");
  for (const [source, key] of [[users, "users"], [reservations, "reservations"]]) {
    assert.match(source, new RegExp(`compareAndSet\\("${key}", null, JSON\\.stringify\\(empty\\)`));
  }
  assert.match(users, /explicit account mutation/);
  assert.match(reservations, /explicit[\s\S]*reservation mutation/);
});

test("Supabase mutations re-apply changes against the latest row after CAS conflicts", () => {
  const users = read("src/lib/data/users.ts");
  const reservations = read("src/lib/data/reservations.ts");
  const adapter = read("src/lib/data/supabase-state.ts");

  assert.match(users, /for \(let attempt = 0; attempt < 12; attempt \+= 1\)/);
  assert.match(users, /let versioned = await supabaseState\.readVersioned\("users"\)/);
  assert.match(users, /const outcome = mutate\(current\)/);
  assert.match(users, /versioned\.etag,[\s\S]*JSON\.stringify\(outcome\.next\)/);
  assert.match(users, /await mutateAllUsers\(\(current\) =>/);

  assert.match(reservations, /for \(let attempt = 0; attempt < 12; attempt \+= 1\)/);
  assert.match(reservations, /let versioned = await supabaseState\.readVersioned\("reservations"\)/);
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
