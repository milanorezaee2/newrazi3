/**
 * ── «ورودی‌ها» روی Supabase ─────────────────────────────────────────────────
 * جایگزین GET/PATCH /api/admin/intake و GET /api/admin/reservations
 *
 * سه جریان جدا (حساب سایت / ورکشاپ / آکادمی) دقیقاً مثل نسخهٔ PHP، با همان
 * توابع خالص `@/lib/intake` تا شمارش‌ها هیچ‌وقت با هم قاطی نشوند.
 */
import { isFreePrice } from "@/lib/academy-live";
import {
  accountRow,
  byItem,
  reservationRow,
  summarize,
  type IntakeRow,
  type IntakeStream,
  type IntakeSummary,
} from "@/lib/intake";
import type { AcademyReservation, SiteContent } from "@/lib/types";
import { CONTENT_COLUMN, CONTENT_ROW_ID, TABLES, supabase } from "./client";

export interface IntakePayload {
  streams: Record<IntakeStream, IntakeRow[]>;
  items: {
    slug: string;
    title: { fa: string; en: string } | null;
    stream: IntakeStream;
    startsAt?: string;
    total: number;
    pending: number;
  }[];
  summary: IntakeSummary[];
  counts: { site: number; workshop: number; academy: number; pending: number };
}

type ReservationDbRow = {
  id: string;
  event_slug: string;
  event_type: string;
  event_title: unknown;
  starts_at: string | null;
  user_id: string | null;
  name: string | null;
  email: string | null;
  status: string;
  payment_required: boolean | null;
  access_granted: boolean | null;
  source: string | null;
  created_at: string | null;
};

type ProfileDbRow = {
  id: string;
  name: string | null;
  email: string | null;
  role: string | null;
  method: string | null;
  source: string | null;
  created_at: string | null;
};

function toReservation(row: ReservationDbRow): AcademyReservation {
  return {
    id: row.id,
    eventSlug: row.event_slug,
    eventType: (row.event_type === "workshop" || row.event_type === "webinar" ? row.event_type : "course"),
    eventTitle: (row.event_title ?? { fa: "", en: "" }) as AcademyReservation["eventTitle"],
    startsAt: row.starts_at ?? "",
    userId: row.user_id ?? undefined,
    name: row.name ?? "",
    email: row.email ?? "",
    createdAt: row.created_at ?? new Date(0).toISOString(),
    status: (row.status === "cancelled" || row.status === "attended" ? row.status : "reserved"),
    paymentRequired: row.payment_required ?? undefined,
    accessGranted: row.access_granted ?? undefined,
    source: row.source ?? undefined,
  };
}

/** همهٔ رزروها — برای شمارش صندلی‌ها در آکادمی و فهرست ورودی‌ها */
export async function loadReservations(): Promise<AcademyReservation[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(TABLES.reservations)
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return (data as ReservationDbRow[]).map(toReservation);
}

/** PATCH /api/admin/reservations */
export async function patchReservation(
  id: string,
  body: { status?: string; accessGranted?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: "server_error" };
  const patch: Record<string, unknown> = {};
  if (body.status) patch.status = body.status;
  if (typeof body.accessGranted === "boolean") patch.access_granted = body.accessGranted;
  if (Object.keys(patch).length === 0) return { ok: true };
  const { error } = await supabase.from(TABLES.reservations).update(patch).eq("id", id);
  return error ? { ok: false, error: "update_failed" } : { ok: true };
}

/** GET /api/admin/intake */
export async function loadIntake(): Promise<IntakePayload> {
  const empty: IntakePayload = {
    streams: { site: [], workshop: [], academy: [] },
    items: [],
    summary: [],
    counts: { site: 0, workshop: 0, academy: 0, pending: 0 },
  };
  if (!supabase) return empty;

  const [contentRes, reservations, profilesRes] = await Promise.all([
    supabase.from(TABLES.content).select(CONTENT_COLUMN).eq("id", CONTENT_ROW_ID).maybeSingle(),
    loadReservations(),
    supabase
      .from(TABLES.profiles)
      .select("id,name,email,role,method,source,created_at")
      .order("created_at", { ascending: false }),
  ]);

  const site = (contentRes.data as Record<string, unknown> | null)?.[CONTENT_COLUMN] as SiteContent | undefined;
  const education = site?.education ?? [];
  const itemBySlug = new Map(education.map((item) => [item.slug, item]));
  const artistById = new Map((site?.artists ?? []).map((artist) => [artist.id, artist]));

  const seatsTaken = new Map<string, number>();
  for (const reservation of reservations) {
    if (reservation.status === "cancelled") continue;
    seatsTaken.set(reservation.eventSlug, (seatsTaken.get(reservation.eventSlug) ?? 0) + 1);
  }

  const registrationRows: IntakeRow[] = reservations.map((reservation) => {
    const item = itemBySlug.get(reservation.eventSlug);
    const row = reservationRow(reservation);

    const withPayment = (() => {
      if (reservation.paymentRequired === undefined && item) {
        const due = !isFreePrice(item.price) && reservation.accessGranted !== true;
        return { ...row, paymentDue: due, state: due && row.state === "confirmed" ? ("pending" as const) : row.state };
      }
      return row;
    })();

    if (!item) return withPayment;

    const teacherId = item.liveEvent?.instructorId ?? item.authorId;
    const teacher = teacherId ? artistById.get(teacherId) : undefined;
    return {
      ...withPayment,
      itemPrice: isFreePrice(item.price) ? 0 : (item.price?.fa ?? null),
      capacity: item.liveEvent?.capacity ?? null,
      registered: seatsTaken.get(item.slug) ?? item.liveEvent?.registeredCount ?? null,
      teacherName: teacher?.name?.fa ?? item.ownerName?.trim() ?? item.liveEvent?.instructorName ?? null,
    };
  });

  const accountRows: IntakeRow[] = ((profilesRes.data ?? []) as ProfileDbRow[])
    .filter((user) => user.role !== "admin" && user.role !== "artist")
    .map((user) =>
      accountRow({
        id: user.id,
        name: user.name ?? "",
        email: user.email ?? "",
        role: user.role ?? "user",
        createdAt: user.created_at ?? new Date(0).toISOString(),
        method: user.method ?? undefined,
        source: user.source ?? (user.method === "email" ? "email" : "form"),
      }),
    );

  const rows = [...registrationRows, ...accountRows];
  const streams = {
    site: accountRows,
    workshop: registrationRows.filter((row) => row.stream === "workshop"),
    academy: registrationRows.filter((row) => row.stream === "academy"),
  };

  return {
    streams,
    summary: summarize(rows),
    items: byItem(registrationRows),
    counts: {
      site: streams.site.length,
      workshop: streams.workshop.length,
      academy: streams.academy.length,
      pending: rows.filter((row) => row.state === "pending").length,
    },
  };
}
