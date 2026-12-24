/**
 * ── اتاق زندهٔ وبینار روی Supabase ───────────────────────────────────────────
 * جایگزین /api/webinar/<slug>/signal (GET/POST) — همان قرارداد پاسخ‌ها.
 *
 * همهٔ کارها در یک تابع دیتابیس انجام می‌شود: rosie_webinar_signal
 * (وضعیت اتاق در جدول rosie_webinar_rooms نگهداری می‌شود).
 */
import { supabase } from "./client";

type AnyRecord = Record<string, unknown>;

async function call(
  slug: string,
  args: { role?: string | null; type?: string | null; payload?: AnyRecord },
): Promise<AnyRecord> {
  if (!supabase) return { ok: false, error: "signal_error" };
  const { data, error } = await supabase.rpc("rosie_webinar_signal", {
    p_slug: slug,
    p_role: args.role ?? null,
    p_type: args.type ?? null,
    p_payload: args.payload ?? {},
  });
  if (error) return { ok: false, error: "signal_error", message: error.message };
  return (data as AnyRecord) ?? { ok: false, error: "signal_error" };
}

/** وضعیت عمومی رویداد: scheduled | live | ended */
export async function webinarEventStatus(slug: string): Promise<{ ok: boolean; status?: string; error?: string }> {
  const result = await call(slug, { role: "event" });
  if (result.ok !== true) return { ok: false, error: String(result.error ?? "signal_error") };
  return { ok: true, status: String(result.status ?? "scheduled") };
}

/** سرورهای ICE (STUN عمومی؛ TURN جداگانه تنظیم می‌شود) */
export async function webinarIceServers(
  slug: string,
  client: "broadcaster" | "viewer",
  viewerId?: string,
): Promise<{ ok: boolean; iceServers?: RTCIceServer[]; turnConfigured?: boolean }> {
  const result = await call(slug, { role: "ice", payload: { client, viewerId: viewerId ?? "" } });
  if (result.ok !== true) return { ok: false };
  return {
    ok: true,
    iceServers: (result.iceServers as RTCIceServer[] | undefined) ?? [],
    turnConfigured: Boolean(result.turnConfigured),
  };
}

/** ثبت‌نام بیننده در اتاق (رزرو و بررسی دسترسی هم انجام می‌شود) */
export async function registerWebinarViewer(
  slug: string,
  input: { viewerId: string; name: string; email: string },
): Promise<{ ok: boolean; error?: string; joinUrl?: string }> {
  const result = await call(slug, { type: "register", payload: input });
  if (result.ok !== true) return { ok: false, error: String(result.error ?? "signal_error") };

  // ورکشاپ با لینک جلسهٔ خارجی (Meet): لینک فقط به کسی داده می‌شود که ثبت‌نامش تأیید شده
  let joinUrl: string | undefined;
  if (supabase) {
    const { data } = await supabase.rpc("rosie_webinar_join_url", { p_slug: slug });
    if (typeof data === "string" && data.startsWith("https://")) joinUrl = data;
  }
  return { ok: true, joinUrl };
}

/** خواندن وضعیت اتاق از نگاه بیننده */
export async function webinarViewerState(slug: string, viewerId: string): Promise<AnyRecord | null> {
  const result = await call(slug, { role: "viewer", payload: { viewerId } });
  if (result.ok === false) return null;
  return result;
}

/** خواندن وضعیت اتاق از نگاه پخش‌کننده (ادمین) */
export async function webinarBroadcasterState(slug: string): Promise<AnyRecord | null> {
  const result = await call(slug, { role: "broadcaster" });
  if (result.ok === false) return null;
  return result;
}

/** ارسال سیگنال: start / end / offer / answer / ice-broadcaster / ice-viewer / chat / qa / qa-answer / join */
export async function postWebinarSignal(slug: string, body: AnyRecord): Promise<AnyRecord> {
  const { type, ...payload } = body;
  const result = await call(slug, { type: type ? String(type) : null, payload });
  if (result.ok === false) throw new Error(String(result.error ?? "signal_error"));
  return result;
}
