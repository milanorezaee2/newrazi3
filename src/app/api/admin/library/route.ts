import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { withNoStore } from "@/lib/http";
import { getContent } from "@/lib/data/store";
import { clientIp, recordAttempt, retryAfterSeconds, tooManyAttempts } from "@/lib/rate-limit";
import {
  LIBRARY_FORMATS,
  LIBRARY_MAX_BYTES,
  deleteLibraryFile,
  libraryStorageKey,
  newLibraryBookId,
  storeLibraryFile,
} from "@/lib/academy/library";
import type { LibraryBook } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/admin/library — upload (or replace) a book file.
 *
 * A browser upload carries a file and nothing else; the shelf entry itself is
 * written into the content document by the admin panel, exactly like any other
 * piece of content. Keeping the two apart means a failed upload never leaves a
 * half-written record, and a book without a file is visible instead of hidden.
 *
 * Body: multipart/form-data { file, bookId? }
 * Answer: { ok, file: { id, ext, format, sizeBytes, fileName } }
 */
export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ ok: false, error: "unauthorized" }, withNoStore({ status: 401 }));

  const rateKey = `library-upload:${clientIp(req)}`;
  if (tooManyAttempts(rateKey)) {
    const response = NextResponse.json({ ok: false, error: "too_many_attempts" }, withNoStore({ status: 429 }));
    const retry = retryAfterSeconds(rateKey);
    if (retry > 0) response.headers.set("retry-after", String(retry));
    return response;
  }
  recordAttempt(rateKey);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_form_data" }, withNoStore({ status: 400 }));
  }

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "missing_file" }, withNoStore({ status: 400 }));
  if (file.size > LIBRARY_MAX_BYTES) {
    return NextResponse.json(
      { ok: false, error: "file_too_large", maxBytes: LIBRARY_MAX_BYTES },
      withNoStore({ status: 413 }),
    );
  }

  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!LIBRARY_FORMATS.some((entry) => entry.ext === ext)) {
    return NextResponse.json(
      { ok: false, error: "unsupported_format", allowed: LIBRARY_FORMATS.map((entry) => entry.ext) },
      withNoStore({ status: 415 }),
    );
  }

  const requested = String(form.get("bookId") ?? "").trim();
  const id = libraryStorageKey(requested, ext) ? requested : newLibraryBookId();

  try {
    const stored = await storeLibraryFile(file, id, ext);
    return NextResponse.json(
      {
        ok: true,
        file: {
          id,
          ext,
          format: LIBRARY_FORMATS.find((entry) => entry.ext === ext)!.labelFa,
          sizeBytes: stored.sizeBytes,
          fileName: file.name.slice(0, 160),
        },
      },
      withNoStore(),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "storage_error";
    if (message === "invalid_file_data") {
      return NextResponse.json({ ok: false, error: "invalid_file_data" }, withNoStore({ status: 415 }));
    }
    if (message === "media_read_only") {
      return NextResponse.json(
        { ok: false, error: "media_read_only", hint: "connect_s3" },
        withNoStore({ status: 503 }),
      );
    }
    console.error("[admin/library] upload failed:", error);
    return NextResponse.json({ ok: false, error: "storage_error" }, withNoStore({ status: 502 }));
  }
}

/**
 * DELETE /api/admin/library?slug=<book>&file=1
 *
 * `file=1` removes only the stored file (used when a book is deleted from the
 * shelf), leaving the record to the panel's own save. Called without it, the
 * route does nothing — records are content, and content changes go through the
 * content document.
 */
export async function DELETE(req: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ ok: false, error: "unauthorized" }, withNoStore({ status: 401 }));

  const url = new URL(req.url);
  const slug = url.searchParams.get("slug")?.trim();
  if (!slug || url.searchParams.get("file") !== "1") {
    return NextResponse.json({ ok: false, error: "invalid_request" }, withNoStore({ status: 400 }));
  }

  const site = await getContent();
  const book = (site.library ?? []).find((entry) => entry.slug === slug);
  if (!book) return NextResponse.json({ ok: false, error: "not_found" }, withNoStore({ status: 404 }));

  await deleteLibraryFile(book as LibraryBook);
  return NextResponse.json({ ok: true }, withNoStore());
}
