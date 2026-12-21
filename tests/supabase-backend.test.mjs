import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("Supabase adapter requires explicit staging target and project host gate", () => {
  const source = read("src/lib/data/supabase-state.ts");
  assert.match(source, /target !== "staging"/);
  assert.match(source, /SUPABASE_STAGING_PROJECT_REF/);
  assert.match(source, /host !== `\$\{stagingProjectRef\}\.supabase\.co`/);
});

test("content migrates the legacy backend before the first Supabase write", () => {
  const source = read("src/lib/data/store.ts");
  assert.match(source, /const legacy = redis\.enabled\(\) \? await redis\.read\(\) : await file\.read\(\)/);
  assert.match(source, /supabase\.compareAndSet\(null, serialized, etag\)/);
  assert.match(source, /const previousEtag = raw \? storedEtag\(raw\) : null/);
});

test("users and reservations use CAS retry loops and do not split reads from writes", () => {
  const users = read("src/lib/data/users.ts");
  const reservations = read("src/lib/data/reservations.ts");
  assert.match(users, /for \(let attempt = 0; attempt < 12; attempt \+= 1\)/);
  assert.match(users, /supabaseState\.compareAndSet\("users"/);
  assert.match(reservations, /for \(let attempt = 0; attempt < 12; attempt \+= 1\)/);
  assert.match(reservations, /supabaseState\.compareAndSet\("reservations"/);
  assert.match(reservations, /redisEnabled\(\) && !supabaseStateEnabled\(\)/);
});
