/**
 * ── پنل ادمین روی Supabase ──────────────────────────────────────────────────
 * جایگزین GET/PUT /api/admin/content
 *
 * خواندن: RPC «rosie_read_admin_content» (فقط نقش admin)
 * نوشتن : RPC «rosie_save_admin_content» با etag برای جلوگیری از بازنویسی هم‌زمان
 */
import { seedContent } from "@/lib/data/seed";
import { supabase } from "./client";
import { publicSiteContent } from "./public-projection";

export type AdminResult<T> =
  | { ok: true; data: T; etag: string | null }
  | { ok: false; code: "unauthorized" | "conflict" | "error"; message?: string };

function newEtag(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** GET /api/admin/content */
export async function getAdminContent<T>(): Promise<AdminResult<T>> {
  if (!supabase) return { ok: false, code: "error", message: "supabase_not_configured" };
  const { data, error } = await supabase.rpc("rosie_read_admin_content");
  if (error) {
    if (error.code === "42501" || /not_admin/i.test(error.message)) return { ok: false, code: "unauthorized" };
    return { ok: false, code: "error", message: error.message };
  }
  const payload = data as { data?: T; etag?: string } | null;
  if (!payload?.data) return { ok: false, code: "error", message: "empty" };
  return { ok: true, data: payload.data, etag: payload.etag ?? null };
}

/** PUT /api/admin/content */
export async function saveAdminContent<T>(
  content: T,
  expectedEtag: string | null,
): Promise<AdminResult<{ ok: true; data: T }>> {
  if (!supabase) return { ok: false, code: "error", message: "supabase_not_configured" };
  if (!expectedEtag) return { ok: false, code: "conflict", message: "missing_etag" };

  const nextEtag = newEtag();
  const { data, error } = await supabase.rpc("rosie_save_admin_content", {
    p_expected_etag: expectedEtag,
    p_next_etag: nextEtag,
    p_admin_state: { etag: nextEtag, data: content },
    p_public_state: publicSiteContent(content),
  });

  if (error) {
    if (error.code === "42501" || /not_admin/i.test(error.message)) return { ok: false, code: "unauthorized" };
    return { ok: false, code: "error", message: error.message };
  }
  if (data !== true) return { ok: false, code: "conflict" };
  return { ok: true, data: { ok: true, data: content }, etag: nextEtag };
}

/** DELETE /api/admin/content — بازگرداندن محتوا به دادهٔ اولیه (seed) */
export async function resetAdminContent<T>(): Promise<AdminResult<{ ok: true }>> {
  const result = await saveAdminContent<unknown>(seedContent, "reset");
  if (!result.ok) return result;
  return { ok: true, data: { ok: true }, etag: result.etag };
}
