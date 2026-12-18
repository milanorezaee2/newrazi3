import { NextResponse } from "next/server";
import { withNoStore } from "@/lib/http";
import { getContent } from "@/lib/data/store";
import { resolveBookAccess } from "@/lib/academy/library-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/academy/library?slug=<book>
 *
 * What the academy sidebar asks about one book: may this visitor open it, and
 * if not, is there a checkout. The file itself is served by
 * `/api/academy/library/[slug]/file`, which repeats the same check.
 */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug")?.trim();
  if (!slug) return NextResponse.json({ ok: false, error: "missing_slug" }, withNoStore({ status: 400 }));

  const site = await getContent();
  const book = (site.library ?? []).find((entry) => entry.slug === slug && entry.published !== false);
  if (!book) return NextResponse.json({ ok: false, error: "not_found" }, withNoStore({ status: 404 }));

  return NextResponse.json({ ok: true, access: await resolveBookAccess(book) }, withNoStore());
}
