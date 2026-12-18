import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { withNoStore } from "@/lib/http";
import { getAllReservations } from "@/lib/data/reservations";
import { getAllUsers } from "@/lib/data/users";
import { getContent } from "@/lib/data/store";
import { isFreePrice } from "@/lib/academy-live";
import { accountRow, byItem, reservationRow, summarize, type IntakeRow } from "@/lib/intake";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/intake
 *
 * The three entrances of the site, already separated:
 *
 *   site      — accounts created on the site itself
 *   workshop  — seats booked for workshops
 *   academy   — course enrolments and webinar seats
 *
 * One request, three independent lists. They are never merged: each row carries
 * the stream it belongs to, so the panel cannot accidentally count a webinar as
 * a workshop or report a site account as a registration.
 *
 * The response also carries per-stream summaries and a per-item breakdown, so
 * the panel renders from the same numbers the operator acts on.
 */
export async function GET() {
  const session = await getAdminSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "unauthorized" }, withNoStore({ status: 401 }));
  }

  const [reservations, users, content] = await Promise.all([
    getAllReservations(),
    getAllUsers(),
    getContent(),
  ]);

  const itemBySlug = new Map(content.education.map((item) => [item.slug, item]));
  const artistById = new Map((content.artists ?? []).map((artist) => [artist.id, artist]));

  /*
   * What the registration is *for*, next to who registered: the price of the
   * item, the room it fills, and the person teaching it. These are read from the
   * item so the list can answer "which session, how much, with whom" without the
   * operator opening the item's own page.
   */
  /* Seats already taken per item, from the reservations themselves. */
  const seatsTaken = new Map<string, number>();
  for (const reservation of reservations) {
    if (reservation.status === "cancelled") continue;
    seatsTaken.set(reservation.eventSlug, (seatsTaken.get(reservation.eventSlug) ?? 0) + 1);
  }

  const registrationRows: IntakeRow[] = reservations.map((reservation) => {
    const item = itemBySlug.get(reservation.eventSlug);
    const row = reservationRow(reservation);

    /* Legacy rows have no stored paymentRequired: derive it from the item. */
    const withPayment = (() => {
      if (reservation.paymentRequired === undefined && item) {
        const due = !isFreePrice(item.price) && reservation.accessGranted !== true;
        return { ...row, paymentDue: due, state: due && row.state === "confirmed" ? "pending" : row.state };
      }
      return row;
    })();

    if (!item) return withPayment;

    const teacherId = item.liveEvent?.instructorId ?? item.authorId;
    const teacher = teacherId ? artistById.get(teacherId) : undefined;
    return {
      ...withPayment,
      /* Free stays free: the item price wins over the stored snapshot. */
      itemPrice: isFreePrice(item.price) ? 0 : item.price?.fa ?? null,
      capacity: item.liveEvent?.capacity ?? null,
      registered: seatsTaken.get(item.slug) ?? item.liveEvent?.registeredCount ?? null,
      /* A teacher who is not in the studio's list is stored by name. */
      teacherName:
        teacher?.name?.fa ?? item.ownerName?.trim() ?? item.liveEvent?.instructorName ?? null,
    };
  });
  /*
   * A booking for a session that has ended stays «confirmed» until an admin
   * marks attendance: the panel shows the session state separately, so an ended
   * event never silently becomes a cancellation.
   */

  const accountRows: IntakeRow[] = users
    .filter((user) => user.role !== "admin" && user.role !== "artist")
    .map((user) =>
      accountRow({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        method: user.method,
        source: user.source ?? (user.method === "google" ? "google" : user.method === "email" ? "email" : "form"),
      }),
    );

  const rows = [...registrationRows, ...accountRows];
  const streams = {
    site: accountRows,
    workshop: registrationRows.filter((row) => row.stream === "workshop"),
    academy: registrationRows.filter((row) => row.stream === "academy"),
  };

  return NextResponse.json(
    {
      ok: true,
      streams,
      summary: summarize(rows),
      items: byItem(registrationRows),
      /** Counters the dashboard can read without re-deriving the model. */
      counts: {
        site: streams.site.length,
        workshop: streams.workshop.length,
        academy: streams.academy.length,
        pending: registrationRows.filter((row) => row.state === "pending").length,
      },
    },
    withNoStore(),
  );
}
