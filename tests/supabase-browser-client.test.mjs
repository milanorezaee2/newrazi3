import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/lib/supabase/browser-client.ts", "utf8");
const envExample = readFileSync(".env.example", "utf8");

test("the Vite browser client only reads public Supabase settings and is lazy without credentials", () => {
  assert.match(source, /VITE_SUPABASE_URL/);
  assert.match(source, /VITE_SUPABASE_ANON_KEY/);
  assert.match(source, /supabase_browser_not_configured/);
  assert.match(source, /createClient\(url, anonKey/);
  assert.doesNotMatch(source, /SERVICE_ROLE|service_role|SUPABASE_STAGING/);
  assert.match(source, /persistSession: true/);
  assert.match(source, /autoRefreshToken: true/);
  assert.match(envExample, /^VITE_SUPABASE_URL=$/m);
  assert.match(envExample, /^VITE_SUPABASE_ANON_KEY=$/m);
});
