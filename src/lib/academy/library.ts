import "server-only";
import crypto from "crypto";
import { deleteObject, getStream, putBuffer } from "@/lib/marketplace/storage";
import { mediaWritable } from "@/lib/media-storage";
import type { LibraryBook } from "@/lib/types";

/**
 * کتابخانه — the studio's book files.
 *
 * A book is never a public URL: the bytes live under `private/library/…` and are
 * only handed out by `/api/academy/library/<slug>/file`, which checks the price
 * and the visitor's own registration first. Free or paid, the file itself stays
 * out of reach of a crawler or a guessed link.
 */

export const LIBRARY_FORMATS: { ext: string; mime: string; labelFa: string }[] = [
  { ext: "pdf", mime: "application/pdf", labelFa: "PDF" },
  { ext: "doc", mime: "application/msword", labelFa: "Word (doc)" },
  {
    ext: "docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    labelFa: "Word (docx)",
  },
  {
    ext: "odt",
    mime: "application/vnd.oasis.opendocument.text",
    labelFa: "OpenDocument",
  },
  { ext: "rtf", mime: "application/rtf", labelFa: "RTF" },
  { ext: "epub", mime: "application/epub+zip", labelFa: "EPUB" },
  { ext: "txt", mime: "text/plain", labelFa: "متن ساده" },
];

export const LIBRARY_MAX_BYTES = 25 * 1024 * 1024;

export const LIBRARY_ID_PATTERN = /^bk_[a-f0-9]{24}$/;

export function newLibraryBookId(): string {
  return `bk_${crypto.randomBytes(12).toString("hex")}`;
}

export function libraryFormat(ext: string) {
  return LIBRARY_FORMATS.find((entry) => entry.ext === ext) ?? null;
}

/** The object key a book's file lives under. Never sent to a browser. */
export function libraryStorageKey(id: string, ext: string): string | null {
  return LIBRARY_ID_PATTERN.test(id) && libraryFormat(ext) ? `private/library/${id}.${ext}` : null;
}

/**
 * The first bytes of a file, checked against its declared format.
 *
 * A PDF, an OOXML package (docx/odt/epub are all ZIP containers), an RTF file
 * and plain text each have a signature; refusing a mismatch means the shelf can
 * never serve something the visitor did not expect — or something executable.
 */
export function matchesSignature(header: Buffer, ext: string): boolean {
  if (header.length < 8) return false;
  const ascii = header.toString("latin1");
  switch (ext) {
    case "pdf":
      return header.subarray(0, 5).toString("latin1") === "%PDF-";
    case "doc":
      /* OLE2 compound document. */
      return header.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    case "docx":
    case "odt":
    case "epub":
      /* ZIP local-file header. */
      return header[0] === 0x50 && header[1] === 0x4b && (header[2] === 0x03 || header[2] === 0x05);
    case "rtf":
      return ascii.startsWith("{\\rtf");
    case "txt":
      /* Plain text must not carry control bytes or an embedded signature. */
      return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(ascii);
    default:
      return false;
  }
}

/** Store a validated book file; returns the key it landed on. */
export async function storeLibraryFile(file: File, id: string, ext: string): Promise<{ storageKey: string; sizeBytes: number }> {
  const rule = libraryFormat(ext);
  const storageKey = libraryStorageKey(id, ext);
  if (!rule || !storageKey) throw new Error("unsupported_format");
  if (!mediaWritable()) throw new Error("media_read_only");
  if (file.size > LIBRARY_MAX_BYTES) throw new Error("file_too_large");
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesSignature(buffer.subarray(0, 16), ext)) throw new Error("invalid_file_data");
  await putBuffer(storageKey, buffer, rule.mime);
  return { storageKey, sizeBytes: buffer.length };
}

export async function streamLibraryFile(book: LibraryBook) {
  return getStream(book.storageKey);
}

export async function deleteLibraryFile(book: LibraryBook) {
  await deleteObject(book.storageKey).catch(() => undefined);
}

/** The public shape of a book: everything except the storage key. */
export function publicBook(book: LibraryBook): Omit<LibraryBook, "storageKey"> {
  const copy: Partial<LibraryBook> = { ...book };
  delete copy.storageKey;
  return copy as Omit<LibraryBook, "storageKey">;
}

/** Free unless a positive price was set. */
export function isFreeBook(book: Pick<LibraryBook, "price">): boolean {
  return !book.price || !(book.price.fa > 0 || book.price.en > 0);
}

/** Files are offered with the book's own name, never a path. */
export function downloadName(book: LibraryBook): string {
  const base = (book.fileName || book.title.fa || book.slug)
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  const withExt = base.toLowerCase().endsWith(`.${book.ext}`) ? base : `${base}.${book.ext}`;
  /* Only ASCII is safe inside a Content-Disposition filename. */
  const ascii = withExt.replace(/[^\x20-\x7e]+/g, "-").replace(/["\\]/g, "");
  return ascii || `${book.id}.${book.ext}`;
}

export function contentDisposition(book: LibraryBook, inline: boolean): string {
  const name = downloadName(book);
  /* RFC 5987 keeps the Persian title available to the browser as well. */
  const utf8 = encodeURIComponent(`${book.title.fa || name}.${book.ext}`.slice(0, 120));
  return `${inline ? "inline" : "attachment"}; filename="${name}"; filename*=UTF-8''${utf8}`;
}
