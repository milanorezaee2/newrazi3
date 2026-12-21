import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const allowedSources = new Set([
  "data/content.json",
  "data/content.pre-vite-supabase.json",
  "data/deploy-content.pre-vite-supabase.json",
  "deploy/content.json",
]);

function stop(message) {
  console.error(`Staging verification stopped: ${message}`);
  process.exit(1);
}

function argument(name) {
  const prefix = `${name}=`;
  return process.argv.slice(2).find((value) => value.startsWith(prefix))?.slice(prefix.length);
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

function differencePaths(expected, actual, prefix = "", output = []) {
  if (output.length >= 20) return output;
  if (Array.isArray(expected) || Array.isArray(actual)) {
    if (!Array.isArray(expected) || !Array.isArray(actual)) output.push(prefix || "/");
    else if (expected.length !== actual.length) output.push(`${prefix || "/"} (array length)`);
    else expected.forEach((value, index) => differencePaths(value, actual[index], `${prefix}/${index}`, output));
    return output;
  }
  if (expected && actual && typeof expected === "object" && typeof actual === "object") {
    const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
    for (const key of keys) {
      if (!(key in expected) || !(key in actual)) output.push(`${prefix}/${key}`);
      else differencePaths(expected[key], actual[key], `${prefix}/${key}`, output);
      if (output.length >= 20) break;
    }
    return output;
  }
  if (expected !== actual) output.push(prefix || "/");
  return output;
}

const source = argument("--source");
if (!source || !allowedSources.has(source)) {
  stop(`pass an explicit approved --source=...; allowed: ${[...allowedSources].join(", ")}`);
}
if (process.env.SUPABASE_MIGRATION_TARGET !== "staging") {
  stop("reads are restricted to a dedicated staging project; set SUPABASE_MIGRATION_TARGET=staging explicitly");
}

const targetValue = process.env.SUPABASE_STAGING_URL;
const serviceRoleKey = process.env.SUPABASE_STAGING_SERVICE_ROLE_KEY;
if (!targetValue || !serviceRoleKey) stop("SUPABASE_STAGING_URL and SUPABASE_STAGING_SERVICE_ROLE_KEY must be configured securely");

let target;
try {
  target = new URL(targetValue);
} catch {
  stop("SUPABASE_STAGING_URL is not a valid URL");
}
if ((target.protocol !== "https:" && !["localhost", "127.0.0.1", "::1"].includes(target.hostname))
  || target.username || target.password || target.search || target.hash) {
  stop("staging endpoint must use HTTPS and must not contain URL credentials, query parameters, or fragments");
}
for (const productionUrl of [process.env.SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_URL]) {
  if (!productionUrl) continue;
  try {
    if (new URL(productionUrl).origin === target.origin) stop("staging URL matches a configured production Supabase URL");
  } catch {
    /* Ignore unrelated malformed production configuration; never print its value. */
  }
}

let raw;
try {
  raw = readFileSync(path.join(root, source), "utf8");
} catch {
  stop(`approved source does not exist: ${source}`);
}
let parsed;
try {
  parsed = JSON.parse(raw);
} catch {
  stop("approved source is not valid JSON");
}
const sourceEnvelope = parsed && typeof parsed === "object" && typeof parsed.etag === "string"
  && parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data);
const expectedData = sourceEnvelope ? parsed.data : parsed;
if (!expectedData || typeof expectedData !== "object" || Array.isArray(expectedData)) stop("source document must be a JSON object");
const expectedEtag = createHash("sha1").update(JSON.stringify(expectedData, null, 2)).digest("hex").slice(0, 16);
if (sourceEnvelope && parsed.etag !== expectedEtag) stop("source envelope ETag does not match its content");
const sourceSha256 = createHash("sha256").update(raw).digest("hex");
const collectionCounts = Object.fromEntries(
  Object.entries(expectedData).filter(([, value]) => Array.isArray(value)).map(([key, value]) => [key, value.length]),
);

target.pathname = "/rest/v1/rosie_admin_state";
target.search = "";
target.searchParams.set("state_key", "eq.content");
target.searchParams.set("select", "state_key,etag,state_json");
let response;
try {
  response = await fetch(target, {
    method: "GET",
    headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
    cache: "no-store",
    redirect: "error",
  });
} catch {
  stop("staging read failed; endpoint details and credentials were not logged");
}
if (!response.ok) stop(`staging read returned HTTP ${response.status}; response body was not logged`);

let rows;
try {
  rows = await response.json();
} catch {
  stop("staging response was not valid JSON");
}
if (!Array.isArray(rows) || rows.length !== 1 || rows[0]?.state_key !== "content") {
  stop("staging must contain exactly one content state row before parity can be confirmed");
}
const row = rows[0];
const envelope = row.state_json;
if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)
  || !envelope.data || typeof envelope.data !== "object" || Array.isArray(envelope.data)) {
  stop("staging content state has an invalid envelope");
}
const differences = differencePaths(canonical(expectedData), canonical(envelope.data));
const etagMatches = row.etag === expectedEtag && envelope.etag === expectedEtag;
if (differences.length || !etagMatches) {
  console.error(JSON.stringify({
    mode: "read-only staging parity check",
    source,
    sourceSha256,
    expectedEtag,
    actualEtag: typeof row.etag === "string" ? row.etag : null,
    etagMatches,
    differencePaths: differences,
    collectionCounts,
  }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({
  mode: "read-only staging parity check",
  source,
  sourceSha256,
  etag: expectedEtag,
  etagMatches: true,
  exactDataMatch: true,
  collectionCounts,
  writesPerformed: 0,
}, null, 2));
