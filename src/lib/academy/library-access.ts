import "server-only";
import { getSession } from "@/lib/auth";
import { getAllReservations } from "@/lib/data/reservations";
import { isFreeBook } from "@/lib/academy/library";
import type { LibraryBook } from "@/lib/types";

/**
 * Who may open a book.
 *
 * Free books are open to everyone; a priced book only to the studio (admin) or
 * to the visitor whose own registration an administrator confirmed. Both the
 * sidebar and the download route call this, so what the page promises and what
 * the server delivers can never drift apart.
 */
export async function resolveBookAccess(book: LibraryBook) {
  const free = isFreeBook(book);
  const session = await getSession();
  const isAdmin = session?.role === "admin";
  let granted = free || isAdmin;

  if (!granted && session) {
    const reservations = await getAllReservations();
    const email = session.email.trim().toLowerCase();
    granted = reservations.some(
      (reservation) =>
        reservation.eventSlug === book.slug &&
        reservation.status !== "cancelled" &&
        reservation.accessGranted === true &&
        (reservation.userId === session.id || reservation.email.trim().toLowerCase() === email),
    );
  }

  return {
    free,
    granted,
    /* A priced book needs the visitor signed in before the studio can grant it. */
    needsSignIn: !free && !granted && !session,
    /** Where a visitor pays, when the book is priced and the panel set a link. */
    paymentUrl: !free && book.paymentUrl ? book.paymentUrl : "",
    price: book.price ?? null,
    signedIn: Boolean(session),
    isAdmin,
  };
}
