/**
 * خواندن محتوا و نشست از Supabase — جایگزین GET /api/content/public
 */
import type { AcademyReservation, SiteContent } from "@/lib/types";
import type { SessionUser } from "@/lib/session";
import { CONTENT_COLUMN, CONTENT_ROW_ID, TABLES, supabase } from "./client";

export interface BootstrapPayload {
  ok: boolean;
  site: SiteContent;
  reservations: AcademyReservation[];
  session: SessionUser | null;
}

type ReservationRow = {
  id: string;
  event_slug: string;
  event_type: string;
  event_title: unknown;
  starts_at: string | null;
  user_id: string | null;
  name: string;
  email: string;
  created_at: string;
  status: string;
  payment_required: boolean | null;
  access_granted: boolean | null;
  source: string | null;
};

function toReservation(row: ReservationRow): AcademyReservation {
  return {
    id: row.id,
    eventSlug: row.event_slug,
    eventType: row.event_type as AcademyReservation["eventType"],
    eventTitle:
      row.event_title && typeof row.event_title === "object"
        ? (row.event_title as AcademyReservation["eventTitle"])
        : { fa: String(row.event_title ?? ""), en: String(row.event_title ?? "") },
    startsAt: row.starts_at ?? "",
    userId: row.user_id ?? undefined,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
    status: row.status as AcademyReservation["status"],
    paymentRequired: row.payment_required ?? false,
    accessGranted: row.access_granted ?? false,
    source: row.source ?? undefined,
  };
}

function toSessionUser(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
} | null, role: string): SessionUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const name = typeof meta.name === "string" && meta.name ? meta.name : (user.email ?? "").split("@")[0];
  return {
    id: user.id,
    name,
    email: user.email ?? "",
    role: role === "admin" ? "admin" : "user",
  };
}

/** نشست فعلی + نقش از جدول پروفایل */
export async function loadSession(): Promise<SessionUser | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data?.user ?? null;
  if (!user) return null;
  const { data: profile } = await supabase
    .from(TABLES.profiles)
    .select("role, name")
    .eq("id", user.id)
    .maybeSingle();
  const session = toSessionUser(user, (profile?.role as string) ?? "visitor");
  if (session && profile?.name) session.name = String(profile.name);
  return session;
}

/** رزروهای کاربر جاری (RLS فقط ردیف‌های خودش را می‌دهد) */
async function loadReservations(userId: string | null): Promise<AcademyReservation[]> {
  if (!supabase || !userId) return [];
  const { data, error } = await supabase
    .from(TABLES.reservations)
    .select("*")
    .eq("user_id", userId);
  if (error || !Array.isArray(data)) return [];
  return (data as ReservationRow[]).map(toReservation);
}

/** همان payload قبلی /api/content/public، ولی از Supabase */
export async function loadBootstrap(): Promise<BootstrapPayload> {
  if (!supabase) throw new Error("supabase_not_configured");

  const { data, error } = await supabase
    .from(TABLES.content)
    .select(CONTENT_COLUMN)
    .eq("id", CONTENT_ROW_ID)
    .maybeSingle();
  if (error) throw error;
  const document = (data as Record<string, unknown> | null)?.[CONTENT_COLUMN];
  if (!document) throw new Error("content_missing");

  const session = await loadSession();
  const reservations = await loadReservations(session?.id ?? null);

  return {
    ok: true,
    site: document as SiteContent,
    reservations,
    session,
  };
}
