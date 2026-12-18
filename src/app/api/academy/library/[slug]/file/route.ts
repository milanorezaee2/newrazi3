import { NextResponse } from "next/server";
import { withNoStore } from "@/lib/http";
import { getContent } from "@/lib/data/store";
import { resolveBookAccess } from "@/lib/academy/library-access";
import { contentDisposition, streamLibraryFile } from "@/lib/academy/library";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const LIBRARY_MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  odt: "application/vnd.oasis.opendocument.text",
  rtf: "application/rtf",
  epub: "application/epub+zip",
  txt: "text/plain; charset=utf-8",
};

type RouteContext = { params: Promise<{ slug: string }> };

/**
 * GET /api/academy/library/[slug]/file
 *
 * The book itself. Free → any visitor; priced → only after the studio confirms
 * the payment. A visitor who may not open it is told exactly that (403) instead
 * of being handed a file, and nothing on this route is cacheable by a shared
 * proxy — the answer depends on who is asking.
 */
export async function GET(request: Request, { params }: RouteContext) {
  const { slug } = await params;
  const site = await getContent();
  const book = (site.library ?? []).find((entry) => entry.slug === slug && entry.published !== false);
  if (!book) return NextResponse.json({ ok: false, error: "not_found" }, withNoStore({ status: 404 }));

  const access = await resolveBookAccess(book);
  if (!access.granted) {
    return NextResponse.json(
      { ok: false, error: access.needsSignIn ? "sign_in_required" : "payment_required", paymentUrl: access.paymentUrl },
      withNoStore({ status: access.needsSignIn ? 401 : 403 }),
    );
  }

  try {
    const file = await streamLibraryFile(book);
    const inline = new URL(request.url).searchParams.get("view") === "1";
    return new NextResponse(file.body, {
      status: 200,
      headers: {
        "content-type": LIBRARY_MIME[book.ext] ?? "application/octet-stream",
        "content-length": String(file.size),
        "content-disposition": contentDisposition(book, inline),
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
        /* The file is the studio's own; never let it execute in this origin. */
        "content-security-policy": "sandbox",
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "file_unavailable" }, withNoStore({ status: 404 }));
  }
}
