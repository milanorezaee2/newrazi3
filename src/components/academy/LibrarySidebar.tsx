"use client";

/**
 * کتابخانه — the academy's shelf, in the academy's sidebar.
 *
 * A free book opens for anyone; a priced one shows its price and, for a paid
 * visitor, a checkout link. Everything that could leak a file happens on the
 * server: this component asks `/api/academy/library` what the visitor may open
 * and then links to the download route, which checks again.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, ChevronDown, Download, Loader2, Lock, Wallet } from "lucide-react";
import { useLocale } from "@/components/providers/AppProviders";
import { cn, faNum, priceLabel } from "@/lib/utils";
import type { LibraryBook } from "@/lib/types";
import { supabaseConfigured } from "@/lib/supabase/client";
import { bookAccess, openLibraryBook } from "@/lib/supabase/library";

/** A book as the page may see it: never the storage key. */
export type PublicBook = Omit<LibraryBook, "storageKey">;

type Access = {
  free: boolean;
  granted: boolean;
  needsSignIn: boolean;
  paymentUrl: string;
  signedIn: boolean;
};

export function LibrarySidebar({ books, previewOnly = false }: { books: PublicBook[]; previewOnly?: boolean }) {
  const { locale } = useLocale();
  const isFA = locale === "fa";
  const [access, setAccess] = useState<Record<string, Access>>({});
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (previewOnly) return;
    let active = true;
    const load = async () => {
      const priced = books.filter((book) => book.price && book.price.fa > 0);
      if (!priced.length) return;

      if (supabaseConfigured) {
        const local = await Promise.all(
          priced.map(async (book) => [book.slug, await bookAccess(book)] as const),
        );
        if (active) setAccess(Object.fromEntries(local));
        return;
      }

      const entries = await Promise.all(
        priced.map(async (book) => {
          try {
            const response = await fetch(`/api/academy/library?slug=${encodeURIComponent(book.slug)}`, {
              credentials: "same-origin",
              cache: "no-store",
            });
            if (!response.ok) return [book.slug, null] as const;
            const payload = (await response.json()) as { access?: Access };
            return [book.slug, payload.access ?? null] as const;
          } catch {
            return [book.slug, null] as const;
          }
        }),
      );
      if (!active) return;
      setAccess(Object.fromEntries(entries.filter(([, value]) => value) as [string, Access][]));
    };
    void load();
    return () => {
      active = false;
    };
  }, [books, previewOnly]);

  if (!books.length) return null;

  const sorted = [...books].sort((a, b) => (b.order ?? 0) - (a.order ?? 0));

  return (
    <aside
      aria-labelledby="academy-library-title"
      className="rounded-2xl border border-border bg-surface p-4 shadow-soft"
    >
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <BookOpen className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="academy-library-title" className="text-sm font-semibold text-foreground">
            {isFA ? "کتابخانه" : "Library"}
          </h2>
          <p className="text-[11px] text-muted">
            {isFA
              ? `${faNum(sorted.length)} کتاب برای مطالعه و دانلود`
              : `${sorted.length} books to read and download`}
          </p>
        </div>
      </div>

      <ul className="mt-3 space-y-2">
        {sorted.map((book) => {
          const free = !book.price || book.price.fa <= 0;
          const state = access[book.slug];
          const mayOpen = free || state?.granted === true;
          const price = book.price ? priceLabel(book.price, locale) ?? "" : "";
          const expanded = openId === book.id;
          return (
            <li key={book.id} className="rounded-xl border border-border bg-background">
              <button
                type="button"
                onClick={() => setOpenId(expanded ? null : book.id)}
                aria-expanded={expanded}
                className="flex w-full items-start gap-2 p-3 text-start"
              >
                <span className="mt-0.5 flex h-9 w-7 shrink-0 items-center justify-center rounded-sm bg-accent/10 text-accent">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium leading-5 text-foreground">{book.title.fa}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-muted">
                    <span className="uppercase tracking-wide">{book.format || book.ext}</span>
                    {free ? (
                      <span className="rounded-full bg-[#eaf4ee] px-1.5 py-px font-medium text-[#2c6b4f]">
                        {isFA ? "رایگان" : "Free"}
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#fdf3ec] px-1.5 py-px font-medium text-[#9a4c1e]">{price}</span>
                    )}
                  </span>
                </span>
                <ChevronDown
                  className={cn("mt-1 h-3.5 w-3.5 shrink-0 text-muted transition-transform", expanded && "rotate-180")}
                  aria-hidden
                />
              </button>

              {expanded && (
                <div className="space-y-2 border-t border-border p-3">
                  {book.description.fa && (
                    <p className="text-[11.5px] leading-6 text-foreground-secondary">{book.description.fa}</p>
                  )}
                  {book.author && <p className="text-[10.5px] text-muted">{book.author}</p>}

                  {previewOnly ? (
                    <p className="rounded-lg border border-dashed border-border px-3 py-2 text-center text-[11px] leading-5 text-foreground-secondary">
                      {isFA ? "دسترسی و دریافت فایل در پیش‌نمایش فعال نیست." : "Book access and file delivery are disabled in this preview."}
                    </p>
                  ) : mayOpen ? (
                    supabaseConfigured ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const result = await openLibraryBook(book.id, book);
                          if (!result.ok) setAccess((current) => ({
                            ...current,
                            [book.slug]: {
                              free: false, granted: false, needsSignIn: result.error === "sign_in_required",
                              paymentUrl: book.paymentUrl ?? "", price: book.price ?? null, signedIn: true, isAdmin: false,
                            },
                          }));
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden />
                        {isFA ? "دانلود کتاب" : "Download"}
                      </button>
                    ) : (
                      <a
                        href={`/api/academy/library/${encodeURIComponent(book.slug)}/file`}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden />
                        {isFA ? "دانلود کتاب" : "Download"}
                      </a>
                    )
                  ) : (
                    <div className="space-y-1.5">
                      <p className="flex items-start gap-1.5 text-[11px] leading-5 text-foreground-secondary">
                        <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                        {state?.needsSignIn
                          ? isFA
                            ? "برای این کتاب، ابتدا وارد حساب خود شوید."
                            : "Sign in first to get this book."
                          : isFA
                            ? "این کتاب پس از تأیید پرداخت در دسترس قرار می‌گیرد."
                            : "This book opens once your payment is confirmed."}
                      </p>
                      {state?.paymentUrl ? (
                        <a
                          href={state.paymentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f6d61] px-3 py-2 text-[12px] font-semibold text-white hover:bg-[#128275]"
                        >
                          <Wallet className="h-3.5 w-3.5" aria-hidden />
                          {isFA ? "پرداخت و دریافت کتاب" : "Pay and get the book"}
                        </a>
                      ) : state?.needsSignIn ? (
                        <Link
                          href="/login"
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12px] font-medium text-foreground hover:bg-background-secondary"
                        >
                          {isFA ? "ورود به حساب" : "Sign in"}
                        </Link>
                      ) : (
                        <p className="text-[10.5px] leading-5 text-muted">
                          {isFA ? "برای هماهنگی پرداخت با آتلیه در تماس باشید." : "Contact the studio to arrange payment."}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/** A quiet placeholder while the page waits for nothing in particular. */
export function LibrarySidebarSkeleton() {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface p-4 text-[11px] text-muted">
      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
      کتابخانه…
    </div>
  );
}
