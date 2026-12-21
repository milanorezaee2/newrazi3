import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

/** Public-only Vite configuration. The anon key is safe to expose only with RLS enabled. */
export function isSupabaseBrowserConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

/** Lazily create the browser client so the Vite preview builds without project credentials. */
export function getSupabaseBrowserClient(): SupabaseClient {
  if (client) return client;
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anonKey } = import.meta.env;
  if (!url || !anonKey) throw new Error("supabase_browser_not_configured");
  client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}
