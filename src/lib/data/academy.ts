import "server-only";
import type { AcademyReservation } from "../types";
import { getAllReservations } from "./reservations";
export { academyOverview, lessonCount, lessonMinutes, previewVideoOf } from "@/lib/academy/overview";
export type { AcademyOverview, AcademyItemStats, AcademyInstructorStats } from "@/lib/academy/overview";

/** Reservations for one item, newest first — used by the course page and the admin console. */
export async function reservationsFor(slug: string): Promise<AcademyReservation[]> {
  const all = await getAllReservations();
  return all
    .filter((reservation) => reservation.eventSlug === slug)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function formatHours(minutes: number): { fa: string; en: string } {
  const hours = minutes / 60;
  const rounded = hours >= 10 ? Math.round(hours) : Math.round(hours * 10) / 10;
  return { fa: `${rounded.toLocaleString("fa-IR")} ساعت`, en: `${rounded} h` };
}
