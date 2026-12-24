/**
 * ── Auth روی Supabase ───────────────────────────────────────────────────────
 * جایگزین /api/auth/* (PHP). همهٔ توابع، شکل پاسخ قبلی را حفظ می‌کنند تا
 * کامپوننت‌های موجود بدون تغییر رفتار کار کنند.
 */
import type { User } from "@/components/providers/AppProviders";
import { TABLES, supabase } from "./client";

type ProfileRow = { name: string | null; email: string | null; role: string | null };

function toUser(
  id: string,
  email: string,
  meta: Record<string, unknown> | undefined,
  profile: ProfileRow | null,
): User {
  const metaName = typeof meta?.name === "string" ? (meta.name as string) : "";
  const role = profile?.role === "admin" ? "admin" : profile?.role === "artist" ? "artist" : "user";
  return {
    id,
    name: profile?.name || metaName || email.split("@")[0] || "",
    email: profile?.email || email,
    role,
  };
}

async function profileFor(id: string): Promise<ProfileRow | null> {
  if (!supabase) return null;
  const { data } = await supabase.from(TABLES.profiles).select("name, email, role").eq("id", id).maybeSingle();
  return (data as ProfileRow | null) ?? null;
}

/** نشست فعلی — معادل GET /api/auth/me */
export async function currentUser(): Promise<User | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data?.user;
  if (!user) return null;
  return toUser(user.id, user.email ?? "", user.user_metadata as Record<string, unknown>, await profileFor(user.id));
}

/** POST /api/auth/login */
export async function loginWithPassword(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string; user?: User }> {
  if (!supabase) return { ok: false, error: "server_error" };
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    const message = (error?.message ?? "").toLowerCase();
    if (message.includes("invalid login")) return { ok: false, error: "invalid_credentials" };
    if (message.includes("email not confirmed")) return { ok: false, error: "email_not_confirmed" };
    return { ok: false, error: "invalid_credentials" };
  }
  const user = toUser(
    data.user.id,
    data.user.email ?? email,
    data.user.user_metadata as Record<string, unknown>,
    await profileFor(data.user.id),
  );
  return { ok: true, user };
}

/** POST /api/auth/signup */
export async function signupWithPassword(
  name: string,
  email: string,
  password: string,
  role: "user" | "artist" = "user",
): Promise<{ ok: boolean; error?: string; user?: User }> {
  if (!supabase) return { ok: false, error: "server_error" };
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, role } },
  });
  if (error) {
    const message = (error.message ?? "").toLowerCase();
    if (message.includes("already registered") || message.includes("already exists")) {
      return { ok: false, error: "email_taken" };
    }
    return { ok: false, error: "signup_failed" };
  }
  if (!data.user) return { ok: true };
  const user = toUser(data.user.id, data.user.email ?? email, { name }, await profileFor(data.user.id));
  return { ok: true, user };
}

/** POST /api/auth/logout */
export async function logoutSession(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut().catch(() => undefined);
}

/**
 * POST /api/auth/email/request — ورود بدون رمز با ایمیل.
 *
 * Supabase به‌صورت پیش‌فرض یک «لینک ورود» می‌فرستد (قالب ایمیل کد عددی را
 * ندارد)، پس همان لینک استفاده می‌شود و کاربر بعد از کلیک، وارد حساب می‌شود.
 */
export async function requestEmailCode(
  email: string,
  redirectTo?: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: "server_error" };
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, ...(redirectTo ? { emailRedirectTo: redirectTo } : {}) },
  });
  if (error) {
    const message = (error.message ?? "").toLowerCase();
    if (message.includes("rate limit") || message.includes("too many") || message.includes("security purposes")) {
      return { ok: false, error: "cooldown" };
    }
    return { ok: false, error: "send_failed" };
  }
  return { ok: true };
}

/** POST /api/auth/email/verify */
export async function verifyEmailCode(
  email: string,
  token: string,
): Promise<{ ok: boolean; error?: string; user?: User }> {
  if (!supabase) return { ok: false, error: "server_error" };
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) {
    const message = (error?.message ?? "").toLowerCase();
    if (message.includes("expired")) return { ok: false, error: "code_expired" };
    return { ok: false, error: "code_invalid" };
  }
  const user = toUser(
    data.user.id,
    data.user.email ?? email,
    data.user.user_metadata as Record<string, unknown>,
    await profileFor(data.user.id),
  );
  return { ok: true, user };
}

/**
 * ورود با گوگل — تا وقتی Client ID/Secret گوگل در Supabase ثبت نشده باشد،
 * خطای روشن «google_not_configured» برمی‌گردد و فرم سالم می‌ماند.
 */
export async function signInWithGoogle(
  redirectTo?: string,
): Promise<{ ok: boolean; url?: string; error?: string }> {
  if (!supabase) return { ok: false, error: "google_not_configured" };
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { ...(redirectTo ? { redirectTo } : {}), skipBrowserRedirect: true },
  });
  if (error) {
    const message = (error.message ?? "").toLowerCase();
    const notConfigured = message.includes("not enabled") || message.includes("missing oauth secret") || message.includes("provider is not enabled");
    return { ok: false, error: notConfigured ? "google_not_configured" : "network" };
  }
  return data?.url ? { ok: true, url: data.url } : { ok: false, error: "network" };
}
