import Link from "next/link";
import type { Locale } from "@/lib/i18n/types";

export function AcademyLiveNotice({ locale, title, message, slug, showLogin = false }: { locale: Locale; title: string; message: string; slug: string; showLogin?: boolean }) {
  return (
    <main className="grid min-h-[70vh] place-items-center bg-background px-6 py-16">
      <div className="w-full max-w-xl rounded-2xl border border-border bg-surface p-8 text-center shadow-soft">
        <h1 className="font-display text-h3 text-foreground">{title}</h1>
        <p className="mt-3 text-body-sm leading-7 text-foreground-secondary">{message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {showLogin && <Link href="/login" className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white">{locale === "fa" ? "ورود / ساخت حساب" : "Sign in / create account"}</Link>}
          <Link href={`/academy/${slug}`} className="rounded-full border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:border-accent hover:text-accent">{locale === "fa" ? "صفحه رویداد" : "Event details"}</Link>
        </div>
      </div>
    </main>
  );
}
