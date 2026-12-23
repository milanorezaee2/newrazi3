"use client";

import Image from "@/components/ui/SiteImage";
import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { useLocale } from "@/components/providers/AppProviders";
import { Reveal } from "@/components/ui/Reveal";
import { cn, faNum, href, t } from "@/lib/utils";
import type { EnrichedPortfolio } from "@/lib/data/queries";
import type { Category } from "@/lib/types";

interface Props {
  items: EnrichedPortfolio[];
  categories: Category[];
  /** Category slug from `?discipline=` — makes a filtered view shareable. */
  initialDiscipline?: string;
}

export function PortfolioGrid({ items, categories, initialDiscipline }: Props) {
  const { locale, dict } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const initial = initialDiscipline
    ? categories.find((category) => category.slug === initialDiscipline)?.id ?? "all"
    : "all";
  const [active, setActive] = useState<string>(initial);

  /**
   * A category has its own address (`/portfolio/category/<slug>`), so selecting
   * one navigates there instead of appending a query string that crawlers drop.
   */
  function select(id: string) {
    setActive(id);
    const slug = categories.find((category) => category.id === id)?.slug;
    const base = pathname.replace(/\/category\/[^/]+$/, "");
    if (slug) router.replace(`${base}/category/${slug}`, { scroll: false });
    else router.replace(base, { scroll: false });
  }

  const sorted = active === "all" ? items : items.filter((c) => c.categoryId === active);
  const activeCategory = categories.find((category) => category.id === active);
  const activeDescription = activeCategory ? t(activeCategory.description, locale) : "";

  return (
    <>
      {/* the sticky control deck */}
      <div className="container-x sticky top-[calc(var(--header-h)+0.75rem)] z-40 mt-8">
        <div className="flex w-fit max-w-full gap-2 overflow-x-auto rounded-2xl border border-border bg-background/90 px-3 py-2.5 shadow-soft backdrop-blur-md sm:flex-wrap sm:overflow-x-visible sm:px-4">
          {[{ id: "all", label: dict.common.all }, ...categories.map((category) => ({ id: category.id, label: t(category.name, locale) }))].map((filter) => (
            <button
              key={filter.id}
              onClick={() => select(filter.id)}
              aria-pressed={active === filter.id}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-sm transition-colors",
                active === filter.id
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-foreground-secondary hover:border-foreground hover:text-foreground"
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>
      {activeDescription && (
        <p className="container-x mt-4 max-w-3xl text-sm leading-7 text-foreground-secondary" aria-live="polite">
          {activeDescription}
        </p>
      )}

      {/* uniform captioned grid */}
      {sorted.length === 0 ? (
        <p className="container-x mt-20 text-center text-body text-muted">{dict.common.empty}</p>
      ) : (
        <div className="public-portfolio-grid container-x mt-8 grid grid-cols-2 gap-x-4 gap-y-9 pb-24 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-7 lg:gap-y-12">
          {sorted.map((c, i) => (
            <Reveal key={c.id} delay={i * 50}>
              <Link href={href(locale, `/portfolio/${c.slug}`)} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-background-secondary">
                  <Image
                    src={c.cover}
                    alt={t(c.title, locale)}
                    fill
                    sizes="(max-width:1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100"
                    style={{ backgroundColor: "var(--accent)" }}
                  />
                  <span
                    aria-hidden
                    className="absolute bottom-3 end-3 flex h-9 w-9 translate-y-2 items-center justify-center rounded-full border border-white/50 bg-black/25 text-white opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-3.5 flex items-baseline justify-between gap-3 border-t border-border pt-3">
                  <p className="text-label text-accent">
                    {c.client.fa || c.client.en ? `${t(c.client, locale)} · ` : ""}{locale === "fa" ? faNum(c.year) : c.year}
                  </p>
                  <span aria-hidden className="h-1.5 w-1.5 shrink-0 rotate-45 bg-accent/40" />
                </div>
                <h3 className="public-card-title mt-2 font-display text-h4 leading-snug text-balance transition-colors group-hover:text-accent sm:text-h3 sm:leading-tight">
                  {t(c.title, locale)}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-caption text-muted">{t(c.subtitle, locale)}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      )}
    </>
  );
}
