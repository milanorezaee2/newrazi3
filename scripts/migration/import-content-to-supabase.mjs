import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, "../..");
const allowedSources = new Set([
  "data/content.json",
  "data/content.pre-vite-supabase.json",
  "data/deploy-content.pre-vite-supabase.json",
  "deploy/content.json",
]);

function argument(name) {
  const prefix = `${name}=`;
  const found = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return found?.slice(prefix.length);
}

function fail(message) {
  console.error(`Content import stopped: ${message}`);
  process.exit(1);
}

const sourceArg = argument("--source");
if (!sourceArg || !allowedSources.has(sourceArg)) {
  fail(`pass an explicit approved --source=...; allowed: ${[...allowedSources].join(", ")}`);
}

const sourcePath = path.join(root, sourceArg);
let raw;
try {
  raw = readFileSync(sourcePath, "utf8");
} catch {
  fail(`source does not exist: ${sourceArg}`);
}

let parsed;
try {
  parsed = JSON.parse(raw);
} catch {
  fail("source is not valid JSON");
}

const isEnvelope = parsed && typeof parsed === "object"
  && typeof parsed.etag === "string"
  && parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data);
const data = isEnvelope ? parsed.data : parsed;
if (!data || typeof data !== "object" || Array.isArray(data)) fail("content document must be a JSON object");

const computedEtag = createHash("sha1").update(JSON.stringify(data, null, 2)).digest("hex").slice(0, 16);
if (isEnvelope && parsed.etag !== computedEtag) fail("source envelope ETag does not match its content; refusing an ambiguous import");
const etag = isEnvelope ? parsed.etag : computedEtag;
const sourceSha256 = createHash("sha256").update(raw).digest("hex");
const collectionCounts = Object.fromEntries(
  Object.entries(data).filter(([, value]) => Array.isArray(value)).map(([key, value]) => [key, value.length]),
);

console.log(JSON.stringify({
  mode: process.argv.includes("--apply") ? "apply" : "dry-run",
  source: sourceArg,
  sourceSha256,
  etag,
  collectionCounts,
}, null, 2));

if (!process.argv.includes("--apply")) {
  console.log("Dry run only. No Supabase connection was made and no data was written.");
  process.exit(0);
}

if (process.env.SUPABASE_MIGRATION_TARGET !== "staging") {
  fail("writes are restricted to a staging project; set SUPABASE_MIGRATION_TARGET=staging explicitly");
}
const supabaseUrl = process.env.SUPABASE_STAGING_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_STAGING_SERVICE_ROLE_KEY?.trim();
const projectRef = process.env.SUPABASE_STAGING_PROJECT_REF?.trim();
if (!supabaseUrl || !serviceRoleKey || !projectRef) {
  fail("SUPABASE_STAGING_URL, SUPABASE_STAGING_PROJECT_REF, and SUPABASE_STAGING_SERVICE_ROLE_KEY must be configured in the secure environment");
}
try {
  const parsedUrl = new URL(supabaseUrl);
  if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== `${projectRef}.supabase.co`
    || parsedUrl.port || parsedUrl.pathname !== "/" || parsedUrl.search || parsedUrl.hash
    || parsedUrl.username || parsedUrl.password) {
    fail("staging URL must be the clean HTTPS URL for the configured Supabase staging project ref");
  }
} catch {
  fail("SUPABASE_STAGING_URL is not a valid HTTPS project URL");
}

const { createClient } = await import("@supabase/supabase-js");
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// INSERT (never upsert) refuses to overwrite a record already in the target.
// This is the same state row used by the server adapter; do not create a second
// content table with a separate source of truth.
const { error } = await supabase.from("rosie_admin_state").insert({
  state_key: "content",
  state_json: { etag, data },
  etag,
});
if (error) fail(`staging insert failed (${error.code ?? "supabase_error"}); no overwrite was attempted`);
console.log("Content copied to the empty staging state key. Source files remain untouched.");
