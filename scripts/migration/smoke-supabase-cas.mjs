import { randomUUID } from "node:crypto";

const projectRef = process.env.SUPABASE_STAGING_PROJECT_REF?.trim();
const stagingUrl = process.env.SUPABASE_STAGING_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_STAGING_SERVICE_ROLE_KEY?.trim();

function fail(message) {
  throw new Error(`Staging CAS smoke test failed: ${message}`);
}

if (process.env.SUPABASE_MIGRATION_TARGET !== "staging" || !projectRef || !stagingUrl || !serviceRoleKey) {
  fail("configure the staging target, project ref, URL, and service-role key in the staging environment");
}
let baseUrl;
try {
  baseUrl = new URL(stagingUrl);
} catch {
  fail("staging URL is invalid");
}
if (baseUrl.protocol !== "https:" || baseUrl.hostname !== `${projectRef}.supabase.co`
  || baseUrl.port || baseUrl.pathname !== "/" || baseUrl.search || baseUrl.hash
  || baseUrl.username || baseUrl.password) {
  fail("staging URL does not match the configured staging project ref");
}

const stateKey = `migration_cas_probe_${randomUUID().replaceAll("-", "")}`;
const firstEtag = `probe-${randomUUID()}`;
const candidates = [
  { etag: `probe-${randomUUID()}`, value: "writer-a" },
  { etag: `probe-${randomUUID()}`, value: "writer-b" },
];
let passed = false;

function stateEndpoint() {
  const url = new URL("/rest/v1/rosie_admin_state", baseUrl);
  url.searchParams.set("state_key", `eq.${stateKey}`);
  return url;
}

async function request(method, { etag, body, prefer } = {}) {
  const url = stateEndpoint();
  if (etag) url.searchParams.set("etag", `eq.${etag}`);
  const response = await fetch(url, {
    method,
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      ...(body ? { "content-type": "application/json" } : {}),
      ...(prefer ? { prefer } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) fail(`${method} returned HTTP ${response.status}; response body and credentials were not logged`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

try {
  const created = await request("POST", {
    body: {
      state_key: stateKey,
      etag: firstEtag,
      state_json: { etag: firstEtag, data: { probe: true, value: "initial" } },
    },
    prefer: "return=minimal",
  });
  void created;
  const rows = await request("GET");
  if (!Array.isArray(rows) || rows.length !== 1 || rows[0]?.etag !== firstEtag) {
    fail("probe row was not readable with its initial ETag");
  }

  const results = await Promise.all(candidates.map(async (candidate) => {
    const updated = await request("PATCH", {
      etag: firstEtag,
      body: {
        state_json: { etag: candidate.etag, data: { probe: true, value: candidate.value } },
        etag: candidate.etag,
      },
      prefer: "return=representation",
    });
    return { ...candidate, won: Array.isArray(updated) && updated.length === 1 };
  }));
  const winners = results.filter((result) => result.won);
  if (winners.length !== 1) fail(`expected exactly one concurrent ETag writer to win; observed ${winners.length}`);

  const finalRows = await request("GET");
  if (!Array.isArray(finalRows) || finalRows.length !== 1 || finalRows[0]?.etag !== winners[0].etag
    || finalRows[0]?.state_json?.data?.value !== winners[0].value) {
    fail("staging row does not contain the winning concurrent update");
  }
  passed = true;
} finally {
  // The random key makes this cleanup safe even if the initial insert response
  // was interrupted after Supabase accepted it.
  const removed = await request("DELETE", { prefer: "return=representation" });
  if (!Array.isArray(removed) || removed.length > 1) {
    fail("temporary probe cleanup could not be confirmed; inspect the unique migration_cas_probe row in staging");
  }
}

if (passed) {
  console.log(JSON.stringify({
    mode: "staging ETag/CAS concurrency smoke test",
    concurrentWriters: candidates.length,
    winningWriters: 1,
    temporaryRowCleanedUp: true,
    writesPerformed: "temporary staging probe only",
  }, null, 2));
}
