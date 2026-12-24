/**
 * ── ثبت‌نام دوره/رویداد روی Supabase ────────────────────────────────────────
 * جایگزین POST /api/academy/enroll
 */
import type { SiteContent } from "@/lib/types";
import { CONTENT_COLUMN, CONTENT_ROW_ID, TABLES, supabase } from "./client";

export interface EnrollResult {
  id: string;
  status: string;
  startsAt: string;
  paymentDue: boolean;
  accessGranted: boolean;
  checkout?: string | null;
}

interface EnrollInput {
  slug: string;
  name: string;
  email: string;
  source?: string;
}

async function loadEducation(slug: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from(TABLES.content)
    .select(CONTENT_COLUMN)
    .eq("id", CONTENT_ROW_ID)
    .maybeSingle();
  if (error || !data) return null;
  const site = (data as Record<string, unknown>)[CONTENT_COLUMN] as SiteContent;
  return site?.education?.find((item) => item.slug === slug) ?? null;
}

export async function enrollWithSupabase(
  input: EnrollInput,
): Promise<{ ok: boolean; enrollment?: EnrollResult; error?: string }> {
  if (!supabase) return { ok: false, error: "server_error" };

  const item = await loadEducation(input.slug);
  if (!item) return { ok: false, error: "not_found" };

  const startsAt = item.liveEvent?.startsAt ?? "";
  const capacity = item.liveEvent?.capacity ?? 0;
  const priceFa = item.price?.fa ?? 0;
  const priceEn = item.price?.en ?? 0;
  const paymentRequired = priceFa > 0 || priceEn > 0;

  // رویداد بسته‌شده یا پر
  if (startsAt && new Date(startsAt).getTime() < Date.now()) {
    return { ok: false, error: "event_closed" };
  }
  if (capacity > 0) {
    const { count } = await supabase
      .from(TABLES.reservations)
      .select("id", { count: "exact", head: true })
      .eq("event_slug", input.slug)
      .neq("status", "cancelled");
    if ((count ?? 0) >= capacity) return { ok: false, error: "event_full" };
  }

  const { data: session } = await supabase.auth.getUser();
  const id = `rsv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  const row = {
    id,
    event_slug: input.slug,
    event_type: item.type,
    event_title: item.title,
    starts_at: startsAt,
    user_id: session?.user?.id ?? null,
    name: input.name,
    email: input.email,
    status: "reserved",
    payment_required: paymentRequired,
    access_granted: !paymentRequired,
    source: input.source ?? "direct",
    created_at: new Date().toISOString(),
  };

  const { error } = await supabase.from(TABLES.reservations).insert(row);
  if (error) {
    if (error.code === "23505") return { ok: false, error: "duplicate" };
    return { ok: false, error: "server_error" };
  }

  return {
    ok: true,
    enrollment: {
      id,
      status: row.status,
      startsAt,
      paymentDue: paymentRequired,
      accessGranted: !paymentRequired,
      checkout: null,
    },
  };
}
