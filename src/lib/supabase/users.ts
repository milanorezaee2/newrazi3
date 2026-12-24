/**
 * ── بخش «کاربران» پنل ادمین ────────────────────────────────────────────────
 * فهرست حساب‌های ثبت‌شده در Supabase + تغییر نقش.
 *
 * هر دو تابع دیتابیس ادمین‌محور هستند و بدون نقش ادمین خطای 42501 می‌دهند؛
 * یک خطای ۴۲۵۰۱ باید به «unauthorized» تبدیل شود تا UI پیام روشن بدهد.
 */
import { supabase } from "./client";

export type AdminUserRole = "user" | "artist" | "admin";

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: AdminUserRole;
  created_at: string | null;
  last_sign_in_at: string | null;
}

export type UsersResult<T> = { ok: true; data: T } | { ok: false; error: string };

function isRole(value: unknown): value is AdminUserRole {
  return value === "user" || value === "artist" || value === "admin";
}

function normalize(row: Partial<AdminUser> | null): AdminUser | null {
  if (!row?.id) return null;
  return {
    id: String(row.id),
    email: typeof row.email === "string" ? row.email : "",
    name: typeof row.name === "string" ? row.name : "",
    role: isRole(row.role) ? row.role : "user",
    created_at: row.created_at ?? null,
    last_sign_in_at: row.last_sign_in_at ?? null,
  };
}

/** فهرست همهٔ حساب‌ها — rosie_admin_list_users() */
export async function listAdminUsers(): Promise<UsersResult<AdminUser[]>> {
  const client = supabase;
  if (!client) return { ok: false, error: "supabase_not_configured" };
  const { data, error } = await client.rpc("rosie_admin_list_users");
  if (error) {
    return { ok: false, error: error.code === "42501" ? "unauthorized" : error.message };
  }
  const rows = Array.isArray(data) ? (data as Partial<AdminUser>[]) : [];
  return { ok: true, data: rows.map(normalize).filter((row): row is AdminUser => row !== null) };
}

/** تغییر نقش — rosie_admin_set_role() */
export async function setAdminUserRole(id: string, role: AdminUserRole): Promise<UsersResult<true>> {
  const client = supabase;
  if (!client) return { ok: false, error: "supabase_not_configured" };
  const { data, error } = await client.rpc("rosie_admin_set_role", { p_id: id, p_role: role });
  if (error) {
    if (error.code === "42501") return { ok: false, error: "unauthorized" };
    if (/cannot_demote_self/.test(error.message)) return { ok: false, error: "cannot_demote_self" };
    if (/invalid_role/.test(error.message)) return { ok: false, error: "invalid_role" };
    if (/user_not_found/.test(error.message)) return { ok: false, error: "user_not_found" };
    return { ok: false, error: error.message };
  }
  return data === true ? { ok: true, data: true } : { ok: false, error: "unexpected" };
}
