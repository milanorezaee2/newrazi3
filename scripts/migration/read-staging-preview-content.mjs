import { createPortfolioPreviewContentFromDocument } from "./create-portfolio-preview-content.mjs";

export function stagingSupabaseCredentials(env = process.env) {
  const target = env.SUPABASE_MIGRATION_TARGET?.trim().toLowerCase();
  const ref = env.SUPABASE_STAGING_PROJECT_REF?.trim();
  const rawUrl = env.SUPABASE_STAGING_URL?.trim();
  const key = env.SUPABASE_STAGING_SERVICE_ROLE_KEY?.trim();
  if (target !== "staging" || !ref || !rawUrl || !key) throw new Error("staging_preview_configuration_required");

  let url;
  try { url = new URL(rawUrl); }
  catch { throw new Error("staging_preview_url_invalid"); }
  if (
    url.protocol !== "https:"
    || url.hostname !== `${ref}.supabase.co`
    || url.port !== ""
    || (url.pathname !== "" && url.pathname !== "/")
    || url.username || url.password || url.search || url.hash
  ) throw new Error("staging_preview_target_mismatch");
  return { url: url.origin, key, projectRef: ref };
}

/** Read only the staging content row, validate the exact staging host, then strip private data. */
export async function readStagingPreviewContent({ env = process.env, fetchImpl = fetch } = {}) {
  const { url, key } = stagingSupabaseCredentials(env);
  const endpoint = new URL(`${url}/rest/v1/rosie_admin_state`);
  endpoint.searchParams.set("state_key", "eq.content");
  endpoint.searchParams.set("select", "state_json");
  endpoint.searchParams.set("limit", "1");
  const response = await fetchImpl(endpoint, {
    method: "GET",
    headers: { apikey: key, authorization: `Bearer ${key}`, accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`staging_preview_read_http_${response.status}`);
  const rows = await response.json();
  if (!Array.isArray(rows) || !rows[0] || !Object.hasOwn(rows[0], "state_json")) {
    throw new Error("staging_content_row_missing");
  }
  return createPortfolioPreviewContentFromDocument(rows[0].state_json);
}
