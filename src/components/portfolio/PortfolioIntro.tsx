import Image from "@/components/ui/SiteImage";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { StatCounter } from "@/components/ui/StatCounter";
import { DEFAULT_PORTFOLIO_PROFILE, portfolioContentHref, type PortfolioProfileContent } from "@/lib/portfolio-page-content";
import type { Locale } from "@/lib/i18n/types";
import { cn, t } from "@/lib/utils";
import { localizedCopy, type PageSectionCopy } from "@/lib/page-settings";
import { Quote } from "lucide-react";

/**
 * The founder's introduction — an editorial spread:
 *
 *   breath    the separator between the hero and the dossier (kept)
 *   hero      the eyebrow row, the oversized two-line name beside an arch
 *             portrait (the outlined name slides out from behind it), the
 *             byline rule, and a vertical latin rail on the reading edge
 *   quote     a full-bleed ink strip carrying the manifesto over a faint
 *             lattice pattern — the motif the studio works in
 *   ۰۱ درباره  the biography as a reading column — drop-capped lead, method
 *             paragraph, the founder's own voice, the academy paragraph and
 *             the three actions — beside marginal notes (Field / Method /
 *             Practice / Studio)
 *   stats     one baseline row of counters between two strong rules
 *   ۰۲ مسیر   the professional path: outlined periods over nodes on a line
 *   ۰۳ نگاه   the facts as editorial rows, closed by the jade academy bridge
 *
 * Server-rendered (the copy is plain data in `@/lib/razieh-profile`), so every
 * line of the introduction is present in the first HTML response.
 */

/** A numbered chapter rule: big index, title, hairline running to the edge. */
function Chapter({ index, title, className }: { index: string; title: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <h3 className="flex items-baseline gap-3 text-label text-accent">
        <span className="font-display text-h2 leading-none tabular text-accent/40">{index}</span>
        {title}
      </h3>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </div>
  );
}

/** The faint lattice the studio repeats — inline so no extra request is made. */
const LATTICE =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72'%3E%3Cpath d='M36 6 66 36 36 66 6 36Z' fill='none' stroke='%238fd0c4' stroke-opacity='0.18'/%3E%3Ccircle cx='36' cy='36' r='3.5' fill='%238fd0c4' fill-opacity='0.18'/%3E%3Cpath d='M0 0 10 10M72 0 62 10M0 72 10 62M72 72 62 62' stroke='%238fd0c4' stroke-opacity='0.13'/%3E%3C/svg%3E")`;

/** Deep teal wash behind the manifesto: gradient, glow, lattice — layered. */
const MANIFESTO_BG = `${LATTICE}, radial-gradient(55% 75% at 78% 25%, rgba(143,208,196,0.18), rgba(143,208,196,0) 70%), linear-gradient(135deg, #0e5b52 0%, #0a423c 55%, #062b28 100%)`;

export function PortfolioIntro({ locale, copy = {}, profile }: { locale: Locale; copy?: PageSectionCopy; profile?: PortfolioProfileContent }) {
  const p = profile ?? DEFAULT_PORTFOLIO_PROFILE;
  const bio = p.bio.length ? p.bio : DEFAULT_PORTFOLIO_PROFILE.bio;
  const fa = locale === "fa";
  /* The panel can override the founder's headline and one-line role. */
  const name = localizedCopy(copy, "title", locale, t(p.name, locale));
  const role = localizedCopy(copy, "description", locale, t(p.role, locale));
  /* The outlined line under the name is the same name in the other script. */
  const ghost = fa ? p.latin : p.name.fa;
  /* The name breaks after its first word — the editorial stagger of the spread. */
  const nameCut = name.indexOf(" ");
  const nameLine1 = nameCut > 0 ? name.slice(0, nameCut) : name;
  const nameLine2 = nameCut > 0 ? name.slice(nameCut + 1) : "";
  /* The lead's opening word floats, set large in jade. */
  const lead = t(bio[0], locale);
  const leadCut = lead.indexOf(" ");
  const leadOpening = leadCut > 0 ? lead.slice(0, leadCut) : lead;
  const leadRest = leadCut > 0 ? lead.slice(leadCut) : "";
  const academyHref = portfolioContentHref(locale, p.academyBridge.href, "/academy");

  return (
    <>
      {/* ---------- the breath between the hero and the dossier ---------- */}
      <div className="container-x flex items-center gap-5 pb-3 pt-14 md:gap-8 md:pt-24" aria-hidden>
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-border" />
        <span className="flex items-center gap-2.5 md:gap-3">
          <span className="h-1.5 w-1.5 rotate-45 bg-accent/30" />
          <span className="h-2 w-2 rotate-45 bg-accent/60" />
          <span className="h-2.5 w-2.5 rotate-45 bg-accent" />
          <span className="h-2 w-2 rotate-45 bg-accent/60" />
          <span className="h-1.5 w-1.5 rotate-45 bg-accent/30" />
        </span>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-border" />
      </div>

      {/* ================= the editorial hero ================= */}
      <section
        id="about"
        className="public-intro-hero relative scroll-mt-[calc(var(--header-h)+1rem)]"
      >
        <div className="container-x relative px-5 pb-4 pt-6 sm:px-8 md:px-10">
          {/* the vertical rail on the reading edge */}
          <div
            aria-hidden
            className="pointer-events-none absolute top-32 start-0 hidden flex-col items-center gap-4 lg:flex"
          >
            <span
              className="text-[11.5px] uppercase tracking-[0.28em] text-[#8b949d]"
              style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontFamily: "var(--font-serif)" }}
            >
              Atelier Rosie · Founder
            </span>
            <span className="h-[150px] w-px bg-gradient-to-b from-accent to-transparent" />
            <span
              className="text-[11.5px] uppercase tracking-[0.28em] text-[#8b949d]"
              style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontFamily: "var(--font-serif)" }}
            >
              {fa ? "Since ۱۳۸۸" : "Since 2009"}
            </span>
          </div>

          {/* eyebrow row — bilingual, as everywhere on the site */}
          <Reveal>
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <p className="flex items-center gap-3 text-label text-accent">
                <span className="inline-block h-px w-6 bg-accent/60" />
                {t(p.eyebrow, locale)}
              </p>
              <p className="hidden text-label text-muted sm:block" dir={fa ? "ltr" : "rtl"}>
                {t(p.eyebrow, fa ? "en" : "fa")}
              </p>
            </div>
          </Reveal>

          <div className="mt-8 portfolio-intro-spread">
            {/* ---------- the name, staggered over two lines ---------- */}
            <div className="relative min-w-0 lg:pb-14">
              <Reveal>
                <h2
                  className={`public-intro-name font-display text-balance ${fa ? "text-[clamp(3.25rem,9vw,9.2rem)]" : "text-[clamp(2.5rem,6vw,6.5rem)]"}`}
                >
                  <span className="block">{nameLine1}</span>
                  {nameLine2 && <span className="block lg:ms-[14%]">{nameLine2}</span>}
                </h2>
                {/* the outlined counterpart, sliding out from behind the portrait */}
                <p
                  aria-hidden
                  dir={fa ? "ltr" : "rtl"}
                  className={cn(
                    "absolute bottom-[64px] hidden select-none whitespace-nowrap text-transparent lg:block",
                    fa ? "left-[-13rem]" : "right-[-13rem]",
                  )}
                  style={{
                    fontFamily: "var(--font-serif)",
                    WebkitTextStroke: "1px rgba(19,41,59,0.42)",
                    fontSize: "clamp(1.75rem,3vw,3.25rem)",
                    lineHeight: 1.2,
                  }}
                >
                  {ghost}
                </p>
              </Reveal>

            </div>

            {/* ---------- the arch portrait ---------- */}
            <Reveal delay={120} className="relative z-10">
              <figure className="max-w-[360px] lg:max-w-none">
                <div className="relative aspect-[3/3.9] overflow-hidden rounded-b-[18px] rounded-t-[140px] border border-border bg-background-secondary shadow-soft lg:rounded-t-[170px]">
                  <Image
                    src={p.portraitSrc}
                    alt={t(p.portraitAlt, locale)}
                    fill
                    priority
                    quality={100}
                    sizes="(min-width: 1024px) 348px, 90vw"
                    className="object-cover"
                  />
                  <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-accent px-4 py-2 text-caption font-semibold text-accent-foreground shadow-medium">
                    {t(p.since, locale)}
                  </span>
                </div>
                <figcaption className="mt-3 flex items-center gap-3 text-caption text-muted">
                  <span aria-hidden className="h-px w-5 shrink-0 bg-border" />
                  {t(p.portraitCaption, locale)}
                </figcaption>
              </figure>
            </Reveal>
          </div>

          {/* ---------- the byline, full width under the spread ---------- */}
          <Reveal delay={60}>
            <div className="public-intro-byline mt-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-foreground/80 pt-5 text-body-sm">
              <p className="text-foreground-secondary">
                <span className="font-semibold text-foreground">{role}</span>
                {fa && (
                  <>
                    <span aria-hidden className="mx-2 text-muted">
                      ·
                    </span>
                    <span dir="ltr" className="text-muted">
                      {p.latin}
                    </span>
                  </>
                )}
              </p>
              <p
                dir="ltr"
                className="text-xs uppercase tracking-[0.22em] text-muted"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {p.latin} — {t(p.latinRole, locale)}
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= the manifesto, full-bleed on ink ================= */}
      <section
        className="relative isolate overflow-hidden text-white"
        style={{
          backgroundImage: MANIFESTO_BG,
          backgroundSize: "72px 72px, cover, cover",
        }}
      >
        <div className="container-x relative px-5 py-16 text-center sm:px-8 md:px-10 md:py-20">
          <Reveal>
            <figure className="mx-auto max-w-3xl">
              <span
                aria-hidden
                className="block text-[4.5rem] leading-[0.5] text-[#8fd0c4]"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                ”
              </span>
              <blockquote
                className="public-quote mt-8 text-balance text-[clamp(1.5rem,3vw,2.25rem)] leading-[1.75]"
                style={{ fontFamily: fa ? "var(--font-fa-display)" : "var(--font-serif)" }}
              >
                «{t(p.pullQuote, locale)}»
              </blockquote>
              <figcaption className="mt-6 flex items-center justify-center gap-3 text-caption text-white/50">
                <span aria-hidden className="h-px w-6 bg-white/35" />
                {name}
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* ================= ۰۱ — the reading column ================= */}
      <section data-plate className="public-reading-section relative overflow-hidden">
        <div className="container-x relative px-5 pb-16 pt-14 sm:px-8 md:px-10 md:pt-20">
          {/* the chapter numeral, outlined, living in the margin */}
          <span
            aria-hidden
            className="pointer-events-none absolute -top-1 start-[-1.5rem] hidden select-none text-[17rem] leading-none text-transparent lg:block"
            style={{ fontFamily: "var(--font-serif)", WebkitTextStroke: "1.5px rgba(15,109,97,0.22)" }}
          >
            {fa ? "۰۱" : "01"}
          </span>

          <div className="relative z-10 mt-6 grid gap-12 portfolio-profile-reading-grid lg:gap-16">
            <div className="min-w-0">
              <Chapter index={fa ? "۰۱" : "01"} title={t(p.aboutTitle, locale)} />

              {/* lead — the opening word floats, set large in jade */}
              <Reveal>
                <p className="public-reading-lead mt-8 text-justify text-[clamp(1.125rem,1.5vw,1.3rem)] leading-[1.95] text-foreground">
                  <span
                    className="float-start me-3 mt-1 text-[clamp(2.1rem,3vw,2.75rem)] leading-[1.05] text-accent"
                    style={{ fontFamily: fa ? "var(--font-fa-display)" : "var(--font-serif)" }}
                  >
                    {leadOpening}
                  </span>
                  {leadRest}
                </p>
              </Reveal>

              {/* the method — later paragraphs remain editable as a list in the panel */}
              {bio[1] && (
                <Reveal delay={80}>
                  <p className="public-reading-body mt-6 text-justify text-[1.0625rem] leading-[2.05] text-foreground-secondary">
                    {t(bio[1], locale)}
                  </p>
                </Reveal>
              )}

              {/* the founder's own voice */}
              <Reveal delay={80}>
                <figure className="mt-7 border-s-2 border-accent ps-5 sm:ps-6">
                  <Quote className="h-5 w-5 text-accent" aria-hidden strokeWidth={1.75} />
                  <blockquote className="public-reading-quote mt-3 text-justify text-[clamp(1.0625rem,1.4vw,1.2rem)] leading-[1.95] text-foreground">
                    {t(p.firstPerson, locale)}
                  </blockquote>
                  <figcaption className="mt-3 flex items-center gap-3 text-caption text-muted">
                    <span aria-hidden className="h-px w-5 bg-accent/50" />
                    {t(p.firstPersonSig, locale)}
                  </figcaption>
                </figure>
              </Reveal>

              {/* additional biography paragraphs */}
              {bio.slice(2).map((paragraph, index) => (
                <Reveal key={`bio-${index + 2}`} delay={80 + index * 40}>
                  <p className="public-reading-body mt-6 text-justify text-[1.0625rem] leading-[2.05] text-foreground-secondary">
                    {t(paragraph, locale)}
                  </p>
                </Reveal>
              ))}

              {/* the three actions */}
              <Reveal delay={120} className="mt-9 flex flex-wrap items-center gap-3">
                <Button href="#works" variant="accent">
                  {t(p.ctaWorks, locale)}
                </Button>
                <Button href={portfolioContentHref(locale, p.ctaStartHref, "/start")} variant="outline">
                  {t(p.ctaStart, locale)}
                </Button>
                <a
                  href={academyHref}
                  className="inline-flex h-10 items-center gap-2 px-2 text-sm font-semibold text-accent"
                >
                  {t(p.ctaAcademy, locale)}
                  <span aria-hidden>←</span>
                </a>
              </Reveal>
            </div>

            {/* ---------- the marginal notes ---------- */}
            <aside className="min-w-0">
              <Reveal delay={60} className="lg:pt-16">
                {p.sideNotes.map((note) => (
                  <div key={note.k.en} className="border-t border-border py-4">
                    <p
                      dir="ltr"
                      className="text-[11px] uppercase tracking-[0.2em] text-accent"
                      style={{ fontFamily: "var(--font-serif)" }}
                    >
                      {t(note.k, locale)}
                    </p>
                    <p className="mt-1.5 text-justify text-sm leading-[1.8] text-foreground-secondary">{t(note.v, locale)}</p>
                  </div>
                ))}
              </Reveal>
            </aside>
          </div>
        </div>
      </section>

      {/* ================= the counters, one baseline row ================= */}
      <section className="public-stats border-y border-foreground/80">
        <div className="container-x px-5 py-8 sm:px-8 md:px-10 md:py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-border rtl:divide-x-reverse">
            {p.stats.map((stat) => (
              <div
                key={stat.label.en}
                className="border-t border-border px-2 pt-5 text-center first:border-t-0 first:pt-0 [&:nth-child(2)]:border-t-0 [&:nth-child(2)]:pt-0 md:border-t-0 md:px-5 md:pt-0"
              >
                <StatCounter
                  raw={t(stat.value, locale)}
                  fa={fa}
                  className="font-display block text-[clamp(1.9rem,3.6vw,3.25rem)] tabular text-accent"
                />
                <p className="mt-2 text-caption text-muted">{t(stat.label, locale)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= ۰۲ — the path, outlined periods over the line ================= */}
      <section className="public-path border-b border-border bg-background-secondary">
        <div className="container-x relative px-5 py-14 sm:px-8 md:px-10">
          <span
            aria-hidden
            className="pointer-events-none absolute -top-1 start-[-1.5rem] hidden select-none text-[17rem] leading-none text-transparent lg:block"
            style={{ fontFamily: "var(--font-serif)", WebkitTextStroke: "1.5px rgba(15,109,97,0.22)" }}
          >
            {fa ? "۰۲" : "02"}
          </span>
          <Chapter index={fa ? "۰۲" : "02"} title={t(p.timelineTitle, locale)} className="relative z-10" />

          <ol className="relative z-10 mt-9 grid gap-9 md:grid-cols-4 md:gap-6">
            {/* the rail: vertical on mobile, horizontal on desktop */}
            <span aria-hidden className="absolute bottom-0 start-[4.5px] top-3 w-px bg-border md:hidden" />
            <span aria-hidden className="absolute inset-x-0 top-[49px] hidden h-px bg-border md:block" />

            {p.timeline.map((milestone, index) => (
              <li key={milestone.period.en} className="relative ps-6 md:ps-0">
                <span
                  aria-hidden
                  className="absolute start-0 top-[6px] h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-background-secondary md:hidden"
                />
                {/* the period, outlined — the year as a display numeral */}
                <p
                  aria-hidden
                  className="hidden whitespace-nowrap text-[1.75rem] leading-none text-transparent md:block"
                  style={{ fontFamily: "var(--font-serif)", WebkitTextStroke: "1px rgba(19,41,59,0.5)" }}
                >
                  {t(milestone.period, locale)}
                </p>
                <span
                  aria-hidden
                  className="relative z-[1] mt-4 hidden h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-background-secondary md:block"
                />
                <p className="mt-3 text-label tabular text-accent">
                  <span className="md:hidden">{t(milestone.period, locale)}</span>
                  <span className="ms-2 text-accent/40">{fa ? ["۰۱", "۰۲", "۰۳", "۰۴"][index] : `0${index + 1}`}</span>
                </p>
                <h4 className="mt-2 font-display text-h4 md:mt-3">{t(milestone.title, locale)}</h4>
                <p className="mt-2 text-justify text-body-sm text-foreground-secondary">{t(milestone.text, locale)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ================= ۰۳ — the facts and the academy bridge ================= */}
      <section className="public-facts container-x relative px-5 pb-16 pt-14 sm:px-8 md:px-10">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-1 start-[-1.5rem] hidden select-none text-[17rem] leading-none text-transparent lg:block"
          style={{ fontFamily: "var(--font-serif)", WebkitTextStroke: "1.5px rgba(15,109,97,0.22)" }}
        >
          {fa ? "۰۳" : "03"}
        </span>
        <Chapter index={fa ? "۰۳" : "03"} title={t(p.factsTitle, locale)} className="relative z-10" />

        {/* the facts as editorial rows: label, value, one hairline each */}
        <dl className="relative z-10 mt-8 grid gap-x-14 md:grid-cols-2">
          {p.facts.map((fact) => (
            <div
              key={fact.label.en}
              className="flex items-baseline justify-between gap-6 border-b border-border py-4"
            >
              <dt className="shrink-0 text-caption text-muted">{t(fact.label, locale)}</dt>
              <dd className="text-end text-sm font-semibold text-foreground">{t(fact.value, locale)}</dd>
            </div>
          ))}
        </dl>

        {/* the jade bridge to the academy */}
        <Reveal className="public-facts-bridge mt-10 flex flex-col gap-4 rounded-2xl bg-accent px-6 py-5 text-accent-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-label text-white/75">{t(p.academyBridge.label, locale)}</p>
            <p className="mt-2 text-body-sm text-white/85">{t(p.academyBridge.note, locale)}</p>
          </div>
          <a
            href={academyHref}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-white px-5 text-[13px] font-semibold text-accent transition-colors hover:bg-white/90 sm:self-center"
          >
            {t(p.academyBridge.cta, locale)}
          </a>
        </Reveal>
      </section>
    </>
  );
}

/** Closing band: how to work with the atelier and its founder. */
export function PortfolioCollaboration({ locale, copy = {}, profile }: { locale: Locale; copy?: PageSectionCopy; profile?: PortfolioProfileContent }) {
  const c = (profile ?? DEFAULT_PORTFOLIO_PROFILE).collaboration;
  const title = localizedCopy(copy, "title", locale, t(c.title, locale));
  const text = localizedCopy(copy, "description", locale, t(c.text, locale));

  return (
    <section className="border-t border-border">
      <div className="container-x section-y flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <h2 className="font-display text-h3 text-balance">{title}</h2>
          <p className="mt-3 text-body-sm text-foreground-secondary">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {c.links.map((link) =>
            link.path.startsWith("mailto:") ? (
              <a
                key={link.path}
                href={portfolioContentHref(locale, link.path, "/start", true)}
                className="inline-flex items-center justify-center rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:border-foreground"
              >
                {t(link.label, locale)}
              </a>
            ) : (
              <Button key={link.path} href={portfolioContentHref(locale, link.path, "/start", true)} variant="outline" size="sm">
                {t(link.label, locale)}
              </Button>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
