"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookMarked,
  ChevronDown,
  Eye,
  EyeOff,
  Film,
  GalleryHorizontalEnd,
  GraduationCap,
  Layers,
  Monitor,
  Palette,
  Play,
  Sparkles,
} from "lucide-react";
import { PageHeroManager } from "@/components/admin/PageHeroManager";
import { PortfolioHeroManager } from "@/components/admin/PortfolioHeroManager";
import { PagePreviewFilmsEditor } from "@/components/admin/PagePreviewFilmsEditor";
import { FilmSourceBadge, HeroFilmEditor } from "@/components/admin/HeroFilmEditor";
import { PageSectionsEditor } from "@/components/admin/PageSectionsEditor";
import { PortfolioEditorialManager } from "@/components/admin/PortfolioEditorialManager";
import { PortfolioExactPreview } from "@/components/admin/PortfolioExactPreview";
import { LibraryManager } from "@/components/admin/LibraryManager";
import {
  resolveHeroFilm,
  resolvePages,
  type PageHeroFilm,
  type PageHeroSettings,
  type PageKey,
  type PagePreviewFilm,
  type PageSectionSetting,
  type PagesSettings,
  type ResolvedHeroFilm,
} from "@/lib/page-settings";
import { publicEducationItems } from "@/lib/academy/publication";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import type { PortfolioHeroSettings, SiteContent } from "@/lib/types";
import { portfolioHero as defaultPortfolioHero } from "@/lib/data/seed";
import { DEFAULT_FOOTER_CONTENT, DEFAULT_PORTFOLIO_PROFILE } from "@/lib/portfolio-page-content";
import { cn } from "@/lib/utils";

/**
 * «مدیریت صفحه‌ها» — a two-page workspace.
 *
 * The left rail is the whole editor: a page (پورتفولیو / آکادمی), then that
 * page's tabs (هیرو / فیلم‌ها / بخش‌ها / ظاهر). One page is open at a time, so
 * content from the two pages is never mixed, and the rail shows at a glance how
 * much of each page is customised, hidden, or still on its shipped defaults.
 */

type PageTab = "hero" | "films" | "sections" | "style" | "books";

interface TabDef {
  id: PageTab;
  label: string;
  hint: string;
  icon: React.ReactNode;
}

const PAGES: {
  id: PageKey;
  label: string;
  path: string;
  blurb: string;
  icon: React.ReactNode;
  accent: string;
  tint: string;
}[] = [
  {
    id: "portfolio",
    label: "پورتفولیو",
    path: "/portfolio",
    blurb: "آثار، معرفی و همکاری",
    icon: <GalleryHorizontalEnd className="h-[15px] w-[15px]" />,
    accent: "#6d7f4b",
    tint: "#f0f2e8",
  },
  {
    id: "academy",
    label: "آکادمی",
    path: "/academy",
    blurb: "دوره‌ها، تضمین‌ها و نقل‌قول‌ها",
    icon: <GraduationCap className="h-[15px] w-[15px]" />,
    accent: "#4c5fa8",
    tint: "#eceef8",
  },
];

export function PagesManager({
  data,
  update,
  save,
  saveErrorMessage,
  openAdminSection,
}: {
  data: SiteContent;
  update: (patch: Partial<SiteContent>) => void;
  openAdminSection?: (section: "portfolios" | "education" | "contact") => void;
  /** The panel's own save — the book shelf writes through it like every tab. */
  save: () => Promise<void>;
  saveErrorMessage?: string | null;
}) {
  const [page, setPage] = useState<PageKey>("portfolio");
  const [tab, setTab] = useState<PageTab>("hero");
  /*
    Both pages stay unfolded by default so every tab of both pages is visible in
    the rail at once; a page block can still be folded to make room.
  */
  const [folded, setFolded] = useState<Partial<Record<PageKey, boolean>>>({});

  const pages = useMemo(() => resolvePages(data.pages), [data.pages]);

  /**
   * The film each hero plays right now — the panel's hero film, else a library
   * film, else what the page ships (the studio film / the featured lesson). The
   * built-in floor is computed exactly the way the two pages compute it.
   */
  const liveFilm: ResolvedHeroFilm = useMemo(() => {
    if (page === "portfolio") {
      return resolveHeroFilm(pages, "portfolio", {
        src: "/videos/academy/preview.mp4",
        poster: "/images/portfolios/pf-process.jpg",
      });
    }
    const published = publicEducationItems(data.education ?? []);
    const featured = published.find((item) => item.featured && item.type === "course") ?? published[0];
    const lessonFilm = featured
      ? featured.videoFiles?.find(
          (video) =>
            video.free === true ||
            featured.lessonList?.some((lesson) => lesson.id === video.lessonId && lesson.free === true),
        ) ?? null
      : null;
    return resolveHeroFilm(pages, "academy", {
      src: lessonFilm?.url ?? "/videos/academy/preview.mp4",
      poster: featured?.image ?? "/images/education/e04.jpg",
      source: lessonFilm ? "lesson" : "built-in",
    });
  }, [pages, page, data.education]);

  const writePages = (next: PagesSettings) => update({ pages: next });

  const writeHero = (hero: PageHeroSettings) => {
    writePages({ ...pages, [page]: { ...pages[page], hero } });
  };

  const writeFilms = (previewFilms: PagePreviewFilm[]) => {
    writePages({ ...pages, [page]: { ...pages[page], previewFilms } });
  };

  const writeSections = (sections: PageSectionSetting[]) => {
    writePages({ ...pages, [page]: { ...pages[page], sections } });
  };

  /* ── Per-page facts shown in the rail ── */
  const facts = (id: PageKey) => {
    const state = pages[id];
    const hidden = state.sections.filter((section) => !section.visible).length;
    const customised = state.sections.filter(
      (section) => Object.keys(section.copy ?? {}).length > 0 || section.items !== undefined,
    ).length;
    return {
      frames: state.hero.slides.length,
      films: state.previewFilms?.length ?? 0,
      sections: state.sections.length,
      hidden,
      customised,
      heroFilm: Boolean(state.hero.film?.src),
    };
  };

  const tabsFor = (id: PageKey): TabDef[] => {
    const state = pages[id];
    const f = facts(id);
    const list: TabDef[] = [
      {
        id: "hero",
        label: "هیرو سینمایی",
        hint: `${f.frames.toLocaleString("fa-IR")} فریم · ${f.heroFilm ? "فیلم اختصاصی" : "فیلم پیش‌فرض"}`,
        icon: <Monitor className="h-[14px] w-[14px]" />,
      },
      {
        id: "films",
        label: "فیلم‌ها",
        hint: f.films ? `${f.films.toLocaleString("fa-IR")} فیلم در کتابخانه` : "کتابخانه خالی",
        icon: <Film className="h-[14px] w-[14px]" />,
      },
      {
        id: "sections",
        label: "بخش‌ها و محتوا",
        hint:
          (f.hidden ? `${f.hidden.toLocaleString("fa-IR")} پنهان` : `${f.sections.toLocaleString("fa-IR")} بخش`) +
          (f.customised ? ` · ${f.customised.toLocaleString("fa-IR")} سفارشی` : ""),
        icon: <Layers className="h-[14px] w-[14px]" />,
      },
    ];
    if (id === "portfolio") {
      list.push({
        id: "style",
        label: "ظاهر و مدرس",
        hint: state.hero.slides.length ? "کارت مدرس و قاب فیلم" : "قاب و کارت مدرس",
        icon: <Palette className="h-[14px] w-[14px]" />,
      });
    }
    if (id === "academy") {
      const bookCount = (data.library ?? []).length;
      list.push({
        id: "books",
        label: "کتاب‌ها",
        hint: bookCount
          ? `${bookCount.toLocaleString("fa-IR")} کتاب · رایگان و فروشی`
          : "آپلود PDF / Word و فروش",
        icon: <BookMarked className="h-[14px] w-[14px]" />,
      });
    }
    return list;
  };

  const activePage = PAGES.find((entry) => entry.id === page) ?? PAGES[0];
  const activeTab = tabsFor(page).find((entry) => entry.id === tab) ?? tabsFor(page)[0];
  const pageFacts = facts(page);

  const open = (id: PageKey, nextTab?: PageTab) => {
    setPage(id);
    setFolded((state) => ({ ...state, [id]: false }));
    if (nextTab) setTab(nextTab);
    else if (id === "academy" && tab === "style") setTab("hero");
    /* «کتاب‌ها» only exists under آکادمی; the other page starts at its hero. */
    else if (id === "portfolio" && tab === "books") setTab("hero");
  };

  return (
    <div className="space-y-4">
      {/* ── سربرگ ── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
            <Layers className="h-5 w-5 text-accent" />
            مدیریت صفحه‌ها
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            دو صفحهٔ عمومی، هر کدام در سایدبار خودش — هیرو، فیلم، و محتوای کامل هر بخش.
          </p>
        </div>
        <Link
          href={activePage.path}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs text-foreground-secondary transition-colors hover:border-accent hover:text-accent"
        >
          <Eye className="h-3.5 w-3.5" />
          دیدن صفحهٔ {activePage.label}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[262px_minmax(0,1fr)]">
        {/* ══════════ سایدبار صفحه‌ها و تب‌ها ══════════ */}
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <div className="overflow-hidden rounded-xl border border-[#e3e8ef] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="border-b border-[#eef1f5] bg-[#fafbfc] px-3 py-2">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted/70">صفحه‌ها</p>
            </div>

            <ul className="divide-y divide-[#f2f4f7]">
              {PAGES.map((entry) => {
                const isOpen = page === entry.id;
                const f = facts(entry.id);
                const isFolded = Boolean(folded[entry.id]);
                return (
                  <li key={entry.id}>
                    {/* سربرگ صفحه */}
                    <button
                      type="button"
                      onClick={() => {
                        /* A folded block opens; an open one switches to this page. */
                        if (isFolded) setFolded((state) => ({ ...state, [entry.id]: false }));
                        open(entry.id);
                      }}
                      aria-expanded={!isFolded}
                      aria-current={isOpen ? "page" : undefined}
                      className={cn(
                        "flex w-full items-center gap-2.5 px-3 py-2.5 text-start transition-colors",
                        isOpen ? "bg-[#f7f8fa]" : "hover:bg-[#fafbfc]",
                      )}
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                        style={{ backgroundColor: isOpen ? entry.tint : "#f4f5f7", color: isOpen ? entry.accent : "#8b94a1" }}
                      >
                        {entry.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-[12.5px] font-semibold", isOpen ? "text-foreground" : "text-foreground-secondary")}>
                          {entry.label}
                        </span>
                        <span className="block truncate text-[9.5px] text-muted">{entry.blurb}</span>
                      </span>
                      <span className="shrink-0 text-[9.5px] tabular-nums text-muted/80">
                        {f.sections.toLocaleString("fa-IR")} بخش
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-3 w-3 shrink-0 text-muted/50 transition-transform duration-200",
                          isFolded ? "rotate-90" : "-rotate-90",
                        )}
                      />
                    </button>

                    {/* تب‌های همین صفحه — همیشه دیده می‌شوند */}
                    {!isFolded && (
                      <ul className="space-y-0.5 bg-[#fbfcfd] px-2 pb-2 pt-1">
                        {tabsFor(entry.id).map((item) => {
                          const isHere = isOpen && tab === item.id;
                          const accent = isHere ? entry.accent : "#a7aeb9";
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => open(entry.id, item.id)}
                                aria-current={isHere ? "true" : undefined}
                                className={cn(
                                  "group flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-start transition-colors",
                                  isHere
                                    ? "bg-white text-foreground shadow-[0_1px_2px_rgba(16,24,40,0.06)] ring-1 ring-[#e3e8ef]"
                                    : "text-foreground-secondary hover:bg-white/70",
                                )}
                              >
                                <span className="mt-0.5 shrink-0" style={{ color: accent }}>
                                  {item.icon}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className={cn("block truncate text-[11.5px]", isHere && "font-semibold")}>
                                    {item.label}
                                  </span>
                                  <span className="mt-px block truncate text-[9px] text-muted/85">{item.hint}</span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* جمع‌بندی صفحهٔ باز */}
            <div className="space-y-1.5 border-t border-[#eef1f5] bg-[#fafbfc] px-3 py-2.5">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted/70">
                وضعیت {activePage.label}
              </p>
              <div className="flex flex-wrap gap-1">
                <RailChip label="فریم هیرو" value={pageFacts.frames} />
                <RailChip label="فیلم" value={pageFacts.films} />
                <RailChip label="بخش" value={pageFacts.sections} />
                {pageFacts.hidden > 0 && <RailChip label="پنهان" value={pageFacts.hidden} tone="muted" />}
                {pageFacts.customised > 0 && <RailChip label="سفارشی" value={pageFacts.customised} tone="accent" />}
              </div>
              <p className="flex items-center gap-1 text-[9.5px] leading-relaxed text-muted">
                {pageFacts.hidden > 0 ? <EyeOff className="h-2.5 w-2.5" /> : <Eye className="h-2.5 w-2.5 text-[#6d7f4b]" />}
                {pageFacts.hidden > 0
                  ? `${pageFacts.hidden.toLocaleString("fa-IR")} بخش روی سایت پنهان است.`
                  : "همهٔ بخش‌ها روی سایت نمایان‌اند."}
              </p>
            </div>
          </div>
        </aside>

        {/* ══════════ محتوای تب باز ══════════ */}
        <section className="min-w-0">
          {/* نوار زمینه */}
          <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-[#e3e8ef] bg-white px-3 py-2">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
              style={{ backgroundColor: activePage.tint, color: activePage.accent }}
            >
              {activePage.icon}
            </span>
            <span className="text-[12px] font-semibold text-foreground">{activePage.label}</span>
            <span className="text-muted/40">/</span>
            <span className="text-[12px] text-foreground-secondary">{activeTab.label}</span>
            {tab === "sections" && (
              <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[9.5px] tabular-nums text-muted">
                {activePage.id === "portfolio"
                  ? pages.portfolio.sections.length.toLocaleString("fa-IR")
                  : pages.academy.sections.length.toLocaleString("fa-IR")}{" "}
                بخش
              </span>
            )}
            <Link
              href={activePage.path}
              target="_blank"
              rel="noreferrer"
              className="mr-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] text-muted transition-colors hover:text-foreground"
            >
              <ArrowUpRight className="h-2.5 w-2.5" />
              پیش‌نمایش زنده
            </Link>
          </div>

          <div key={`${page}-${tab}`} className="anim-fade-up">
            {/* هیرو — توالی عکس‌ها و فیلم داخل قاب */}
            {tab === "hero" && (
              <PageHeroManager
                hero={pages[page].hero}
                onChange={writeHero}
                page={page}
                liveFilm={liveFilm}
                portfolioSettings={data.portfolioHero ?? defaultPortfolioHero}
                filmOptions={(pages[page].previewFilms ?? [])
                  .filter((film) => film.enabled !== false && film.src)
                  .map((film) => ({ id: film.id, title: film.titleFa, src: film.src, poster: film.poster }))}
              />
            )}

            {/* فیلم‌ها — فیلم قاب هیرو + کتابخانه */}
            {tab === "films" && (
              <div className="space-y-4">
                <section className="overflow-hidden rounded-xl border border-[#e3e8ef] bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f2f4f7] px-4 py-3">
                    <div className="flex items-start gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f8f1e2] text-[#8c6820]">
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </span>
                      <div>
                        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                          فیلم کادر هیرو
                          <FilmSourceBadge source={liveFilm.source} />
                        </h3>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                          فیلمی که همین حالا داخل کادر پیش‌نمایش هیروی صفحهٔ {activePage.label} پخش می‌شود.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="px-4 py-3">
                    <HeroFilmEditor
                      value={pages[page].hero.film}
                      builtIn={{
                        src: liveFilm.src,
                        poster: liveFilm.poster,
                        captionFa: liveFilm.captionFa,
                        captionEn: liveFilm.captionEn,
                        sourceLabel: liveFilm.source === "lesson" ? "پیش‌نمایش درس شاخص" : "فیلم پیش‌فرض سایت",
                      }}
                      onChange={(next) =>
                        writeHero({
                          ...pages[page].hero,
                          film: next.src?.trim() ? (next as PageHeroFilm) : undefined,
                        })
                      }
                      onReset={() => writeHero({ ...pages[page].hero, film: undefined })}
                    />
                  </div>
                </section>

                <PagePreviewFilmsEditor
                  films={pages[page].previewFilms ?? []}
                  pageLabel={activePage.label}
                  livePath={activePage.path}
                  onChange={writeFilms}
                />
              </div>
            )}

            {/* بخش‌ها — محتوای کامل هر بخش */}
            {tab === "sections" && (
              <>
                <PageSectionsEditor
                  page={page}
                  sections={pages[page].sections}
                  {...(page === "academy"
                    ? {
                        /* The catalogue toggle removes this many live cards. */
                        impacts: {
                          catalogue: publicEducationItems(data.education ?? []).length,
                        },
                      }
                    : {})}
                  onChange={writeSections}
                  onShowAll={() => writeSections(pages[page].sections.map((section) => ({ ...section, visible: true })))}
                />
                {page === "portfolio" && (
                  <>
                    <PortfolioEditorialManager
                      profile={data.portfolioProfile ?? DEFAULT_PORTFOLIO_PROFILE}
                      footer={data.footerContent ?? DEFAULT_FOOTER_CONTENT}
                      onProfileChange={(portfolioProfile) => update({ portfolioProfile })}
                      onFooterChange={(footerContent) => update({ footerContent })}
                      onOpenManager={openAdminSection}
                      sourceCounts={{
                        works: data.portfolios.filter((work) => isStudioPortfolio(work) && isPublishedPortfolio(work)).length,
                        academy: publicEducationItems(data.education ?? []).length,
                        contact: data.contact?.channels?.filter((channel) => channel.enabled).length ?? 0,
                      }}
                    />
                    <PortfolioExactPreview />
                  </>
                )}
              </>
            )}

            {/* ظاهر و مدرس — فقط پورتفولیو */}
            {tab === "style" && page === "portfolio" && (
              <PortfolioHeroManager
                settings={data.portfolioHero ?? defaultPortfolioHero}
                onChange={(portfolioHero: PortfolioHeroSettings) => update({ portfolioHero })}
              />
            )}

            {/* کتاب‌ها — قفسهٔ کتاب آکادمی: رایگان و فروشی، PDF و Word و … */}
            {tab === "books" && page === "academy" && (
              <LibraryManager
                data={data}
                update={update}
                save={save}
                saveErrorMessage={saveErrorMessage}
              />
            )}
          </div>

          {tab === "style" && page === "academy" && (
            <div className="flex items-start gap-2 rounded-xl border border-[#e3e8ef] bg-white px-4 py-3 text-[11.5px] text-muted">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b1842c]" />
              کارت مدرس و قاب فیلم مخصوص صفحهٔ پورتفولیو است؛ محتوای آکادمی از تب‌های هیرو، فیلم‌ها و بخش‌ها مدیریت می‌شود.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** A compact count chip in the rail footer. */
function RailChip({ label, value, tone = "default" }: { label: string; value: number; tone?: "default" | "muted" | "accent" }) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 rounded-md px-1.5 py-0.5 text-[9.5px]",
        tone === "accent"
          ? "bg-[#f8f1e2] text-[#8c6820]"
          : tone === "muted"
            ? "bg-[#f1f3f5] text-muted"
            : "bg-white text-foreground-secondary ring-1 ring-[#e9edf2]",
      )}
    >
      <span className="tabular-nums font-semibold">{value.toLocaleString("fa-IR")}</span>
      {label}
    </span>
  );
}
