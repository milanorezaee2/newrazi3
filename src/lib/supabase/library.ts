/**
 * ── کتابخانهٔ PDF روی Supabase ───────────────────────────────────────────────
 * جایگزین /api/academy/library و /api/admin/library
 *
 * فایل‌ها در باکت خصوصی `rosie-private` زیر `library/<bookId>/…` می‌نشینند.
 * دسترسی خواندن با سیاست RLS کنترل می‌شود (کتاب رایگان = همه، کتاب پولی = فقط
 * کسی که رزروش تأیید شده) و لینک دانلود همیشه امضاشده و کوتاه‌عمر است.
 */
import type { LibraryBook } from "@/lib/types";
import { PRIVATE_BUCKET, TABLES, supabase } from "./client";

export type BookAccess = {
  free: boolean;
  granted: boolean;
  needsSignIn: boolean;
  paymentUrl: string;
  price: { fa: number; en: number } | null;
  signedIn: boolean;
  isAdmin: boolean;
};

type BookLike = Pick<LibraryBook, "slug"> & { price?: { fa: number; en: number } | null; paymentUrl?: string };

const isFree = (book: Pick<BookLike, "price">) => !book.price || (book.price.fa <= 0 && book.price.en <= 0);

/** همان منطق resolveBookAccess، این بار در مرورگر */
export async function bookAccess(book: BookLike): Promise<BookAccess> {
  const free = isFree(book);
  const paymentUrl = !free && book.paymentUrl ? book.paymentUrl : "";
  const price = book.price ?? null;

  if (!supabase) {
    return { free, granted: free, needsSignIn: false, paymentUrl, price, signedIn: false, isAdmin: false };
  }

  const { data: sessionData } = await supabase.auth.getUser();
  const user = sessionData?.user ?? null;
  const { data: profile } = user
    ? await supabase.from(TABLES.profiles).select("role, email").eq("id", user.id).maybeSingle()
    : { data: null };
  const isAdmin = profile?.role === "admin";

  let granted = free || isAdmin;
  if (!granted && user) {
    const { data: own } = await supabase
      .from(TABLES.reservations)
      .select("id, email, access_granted, status, event_slug")
      .eq("event_slug", book.slug);
    const email = (user.email ?? "").trim().toLowerCase();
    granted = (own ?? []).some(
      (row) =>
        row.access_granted === true &&
        row.status !== "cancelled" &&
        (row.email ?? "").trim().toLowerCase() === email,
    );
  }

  return { free, granted, needsSignIn: !free && !granted && !user, paymentUrl, price, signedIn: Boolean(user), isAdmin };
}

/** گشودن فایل کتاب با لینک امضاشدهٔ ۵ دقیقه‌ای */
export async function openLibraryBook(
  bookId: string,
  book: BookLike,
): Promise<{ ok: boolean; error?: "sign_in_required" | "payment_required" | "file_unavailable" }> {
  if (!supabase) return { ok: false, error: "file_unavailable" };
  const client = supabase;

  const access = await bookAccess(book);
  if (!access.granted) return { ok: false, error: access.needsSignIn ? "sign_in_required" : "payment_required" };

  const { data: objects, error: listError } = await client.storage
    .from(PRIVATE_BUCKET)
    .list(`library/${bookId}`, { limit: 20, sortBy: { column: "created_at", order: "desc" } });
  if (listError || !objects?.length) return { ok: false, error: "file_unavailable" };

  const object = objects.find((entry) => entry.name && !entry.name.endsWith("/"));
  if (!object) return { ok: false, error: "file_unavailable" };

  const { data: signed, error: signError } = await client.storage
    .from(PRIVATE_BUCKET)
    .createSignedUrl(`library/${bookId}/${object.name}`, 300);
  if (signError || !signed?.signedUrl) return { ok: false, error: "file_unavailable" };

  window.open(signed.signedUrl, "_blank", "noopener,noreferrer");
  return { ok: true };
}

const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.oasis.opendocument.text": "odt",
  "application/rtf": "rtf",
  "application/epub+zip": "epub",
  "text/plain": "txt",
};

/** آپلود فایل کتاب از پنل — نتیجه همان شکل قبلی payload.file را دارد */
export async function uploadLibraryFile(
  bookId: string,
  file: File,
): Promise<{
  ok: boolean;
  error?: string;
  storageKey?: string;
  file?: { id: string; ext: string; format: string; sizeBytes: number; fileName: string };
}> {
  if (!supabase) return { ok: false, error: "storage_error" };
  const client = supabase;

  const fromName = file.name.split(".").pop()?.toLowerCase() ?? "";
  const ext = EXT_BY_MIME[file.type] ?? (fromName || "");
  if (!ext) return { ok: false, error: "unsupported_format" };

  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const path = `library/${bookId}/${id}.${ext}`;

  const { error } = await client.storage.from(PRIVATE_BUCKET).upload(path, file, { upsert: true });
  if (error) return { ok: false, error: "storage_error" };

  return {
    ok: true,
    storageKey: path,
    file: { id, ext, format: ext.toUpperCase(), sizeBytes: file.size, fileName: file.name },
  };
}

/** حذف فایل کتاب (همهٔ نسخه‌های یک کتاب) */
export async function deleteLibraryFiles(bookId: string): Promise<void> {
  if (!supabase) return;
  const client = supabase;
  const { data: objects } = await client.storage.from(PRIVATE_BUCKET).list(`library/${bookId}`, { limit: 50 });
  const paths = (objects ?? [])
    .filter((entry) => entry.name && !entry.name.endsWith("/"))
    .map((entry) => `library/${bookId}/${entry.name}`);
  if (paths.length) await client.storage.from(PRIVATE_BUCKET).remove(paths);
}
