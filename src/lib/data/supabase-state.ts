import "server-only";

const TABLE = "rosie_admin_state";

type StateRow = { state_json: unknown; etag: string };

function config() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const target = process.env.SUPABASE_TARGET_ENV?.trim().toLowerCase();
  const stagingProjectRef = process.env.SUPABASE_STAGING_PROJECT_REF?.trim();
  if (!url || !key || target !== "staging" || !stagingProjectRef) return null;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol !== "https:"
      || parsed.hostname !== `${stagingProjectRef}.supabase.co`
      || parsed.port !== ""
      || (parsed.pathname !== "" && parsed.pathname !== "/")
      || parsed.username !== ""
      || parsed.password !== ""
      || parsed.search !== ""
      || parsed.hash !== ""
    ) return null;
  } catch {
    return null;
  }
  return { url, key };
}

export function supabaseStateEnabled(): boolean {
  return config() !== null;
}

function endpoint(key: string): string {
  const cfg = config();
  if (!cfg) throw new Error("supabase_not_configured");
  return `${cfg.url}/rest/v1/${TABLE}?state_key=eq.${encodeURIComponent(key)}`;
}

function headers(prefer?: string): HeadersInit {
  const cfg = config();
  if (!cfg) throw new Error("supabase_not_configured");
  return {
    apikey: cfg.key,
    authorization: `Bearer ${cfg.key}`,
    "content-type": "application/json",
    ...(prefer ? { prefer } : {}),
  };
}

async function readRow(key: string): Promise<StateRow | null> {
  const response = await fetch(`${endpoint(key)}&select=state_json,etag&limit=1`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`supabase_read_${response.status}`);
  const rows = (await response.json()) as StateRow[];
  return rows[0] ?? null;
}

function serialize(value: unknown): string {
  return JSON.stringify(value);
}

export const supabaseState = {
  writable: () => supabaseStateEnabled(),
  async read(key: string): Promise<string | null> {
    const row = await readRow(key);
    return row ? serialize(row.state_json) : null;
  },
  async readVersioned(key: string): Promise<{ json: string; etag: string } | null> {
    const row = await readRow(key);
    return row ? { json: serialize(row.state_json), etag: row.etag } : null;
  },
  async write(key: string, json: string, etag: string): Promise<void> {
    const response = await fetch(endpoint(key), {
      method: "POST",
      headers: headers("resolution=merge-duplicates,return=minimal"),
      body: JSON.stringify({ state_key: key, state_json: JSON.parse(json), etag }),
    });
    if (!response.ok) throw new Error(`supabase_write_${response.status}`);
  },
  async compareAndSet(key: string, previousEtag: string | null, json: string, etag: string): Promise<boolean> {
    if (previousEtag === null) {
      const response = await fetch(endpoint(key), {
        method: "POST",
        headers: headers("resolution=ignore-duplicates,return=minimal"),
        body: JSON.stringify({ state_key: key, state_json: JSON.parse(json), etag }),
      });
      if (!response.ok) throw new Error(`supabase_cas_${response.status}`);
      // PostgREST may return success both when the row was inserted and when a
      // concurrent insert was ignored, so verify the winner by reading back its ETag.
      const inserted = await readRow(key);
      return inserted?.etag === etag;
    }
    const response = await fetch(`${endpoint(key)}&etag=eq.${encodeURIComponent(previousEtag)}`, {
      method: "PATCH",
      headers: headers("return=representation"),
      body: JSON.stringify({ state_json: JSON.parse(json), etag }),
    });
    if (!response.ok) throw new Error(`supabase_cas_${response.status}`);
    const rows = (await response.json()) as StateRow[];
    return rows.length > 0;
  },
  async compareAndRemove(key: string, previousEtag: string): Promise<boolean> {
    const response = await fetch(`${endpoint(key)}&etag=eq.${encodeURIComponent(previousEtag)}`, {
      method: "DELETE",
      headers: headers("return=representation"),
    });
    if (!response.ok) throw new Error(`supabase_delete_${response.status}`);
    const rows = (await response.json()) as StateRow[];
    return rows.length > 0;
  },
};
