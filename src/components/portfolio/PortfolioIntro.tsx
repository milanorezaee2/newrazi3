import Image from "@/components/ui/SiteImage";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { StatCounter } from "@/components/ui/StatCounter";
import { RAZIEH_PROFILE } from "@/lib/razieh-profile";
import type { Locale } from "@/lib/i18n/types";
import { cn, href, t } from "@/lib/utils";
import { localizedCopy, type PageSectionCopy } from "@/lib/page-settings";
import { Quote } from "lucide-react";

/**
 * The founder's dossier — four acts instead of one long column:
 *
 *   stage     a full-bleed ink band right after the breath: the eyebrow, the
 *             oversized name over its outlined counterpart, the byline, the
 *             manifesto set on ink, the portrait, and the counters ticking
 *             along the stage floor
 *   ۰۱ درباره  the biography as a reading column — drop-capped lead, justified
 *             body — beside a sticky dossier rail carrying the disciplines and
 *             the signature, closed by the two actions
 *   ۰۲ مسیر   the professional path as nodes on a single line (vertical on
 *             mobile, a horizontal rail on desktop)
 *   ۰۳ نگاه   the facts as editorial rows — label left, value right — and the
 *             wide jade bridge back to the gallery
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

export function PortfolioIntro({ locale, copy = {} }: { locale: Locale; copy?: PageSectionCopy }) {
  const p = RAZIEH_PROFILE;
  const fa = locale === "fa";
  /* The panel can override the founder's headline and one-line role. */
  const name = localizedCopy(copy, "title", locale, t(p.name, locale));
  const role = localizedCopy(copy, "description", locale, t(p.role, locale));
  /* The outlined line under the name is the same name in the other script. */
  const ghost = fa ? p.latin : p.name.fa;
  const personalHref = p.personalPortfolio.href.startsWith("#")
    ? p.personalPortfolio.href
    : href(locale, p.personalPortfolio.href);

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

      {/* ================= act I — the ink stage ================= */}
      <section
        id="about"
        data-plate
        className="relative isolate overflow-hidden scroll-mt-[calc(var(--header-h)+1rem)] bg-primary text-white"
      >
        {/* a jade wash echoing the hero, and a hairline down the far edge */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(58%_65%_at_80%_30%,rgba(143,208,196,0.14)_0%,rgba(19,41,59,0)_72%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 end-[6%] hidden w-px bg-gradient-to-b from-transparent via-white/20 to-transparent lg:block"
        />

        <div className="container-x relative px-5 pt-12 sm:px-8 md:px-10 md:pt-16">
          <Reveal>
            <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-4">
              <p className="flex items-center gap-3 text-label text-[#8fd0c4]">
                <span className="inline-block h-px w-6 bg-[#8fd0c4]/60" />
                {t(p.eyebrow, locale)}
              </p>
              {/* the same eyebrow in the other language, set small */}
              <p className="text-label hidden text-white/40 sm:block" dir={fa ? "ltr" : "rtl"}>
                {t(p.eyebrow, fa ? "en" : "fa")}
              </p>
            </div>
          </Reveal>

          <div className="mt-8 grid gap-9 md:mt-10 lg:grid-cols-12 lg:items-end lg:gap-12">
            {/* ---------- the name, the byline, the manifesto ---------- */}
            <div className="min-w-0 lg:col-span-7">
              <Reveal>
                <h2
                  className={`font-display text-balance ${fa ? "text-[clamp(2.75rem,7vw,5.75rem)] leading-[1.1]" : "text-[clamp(2.5rem,5.5vw,4.75rem)] leading-[1.05]"}`}
                >
                  {name}
                </h2>
                <p
                  aria-hidden
                  dir={fa ? "ltr" : "rtl"}
                  className="mt-2 select-none text-[clamp(1.35rem,3vw,2.75rem)] leading-[1.25] text-transparent"
                  style={{
                    fontFamily: fa ? "var(--font-serif)" : "var(--font-fa-display)",
                    WebkitTextStroke: "1px rgba(255,255,255,0.32)",
                  }}
                >
                  {ghost}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/15 pt-5 text-body-sm text-white/65">
                  <span>{role}</span>
                  {fa && (
                    <>
                      <span aria-hidden className="text-white/30">
                        ·
                      </span>
                      <span dir="ltr">{p.latin}</span>
                    </>
                  )}
                </div>
              </Reveal>

              <Reveal delay={80}>
                <figure className="mt-8 border-s-2 border-[#8fd0c4] ps-5 sm:ps-6">
                  <Quote className="h-5 w-5 text-[#8fd0c4]" aria-hidden strokeWidth={1.75} />
                  <blockquote
                    className="mt-3 text-balance text-[clamp(1.35rem,2.6vw,2.1rem)] leading-[1.65] text-white/95"
                    style={{ fontFamily: fa ? "var(--font-fa-display)" : "var(--font-serif)" }}
                  >
                    «{t(p.pullQuote, locale)}»
                  </blockquote>
                  <figcaption className="mt-4 flex items-center gap-3 text-caption text-white/50">
                    <span aria-hidden className="h-px w-6 bg-white/30" />
                    {name}
                  </figcaption>
                </figure>
              </Reveal>
            </div>

            {/* ---------- the portrait ---------- */}
            <Reveal delay={120} className="lg:col-span-5">
              <figure className="min-w-0">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] border border-white/10 bg-white/5">
                  <Image
                    src="/images/portfolios/pf-process.jpg"
                    alt={t(p.portraitAlt, locale)}
                    fill
                    priority
                    quality={100}
                    sizes="(min-width: 1024px) 40vw, 92vw"
                    className="object-cover"
                  />
                  <span className="absolute bottom-4 start-4 rounded-full bg-accent px-4 py-2 text-caption font-semibold text-accent-foreground shadow-medium">
                    {t(p.since, locale)}
                  </span>
                </div>
                <figcaption className="mt-3 flex items-center gap-3 text-caption text-white/50">
                  <span aria-hidden className="h-px w-5 shrink-0 bg-white/30" />
                  {t(p.portraitCaption, locale)}
                </figcaption>
              </figure>
            </Reveal>
          </div>

          {/* ---------- the counters along the stage floor ---------- */}
          <Reveal delay={60} className="mt-10 border-t border-white/15 pb-8 pt-6 md:mt-14 md:pb-10 md:pt-7">
            <div className="grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-white/12 rtl:divide-x-reverse">
              {p.stats.map((stat) => (
                <div
                  key={stat.label.en}
                  className="border-t border-white/10 px-2 pt-5 text-center first:border-t-0 first:pt-0 [&:nth-child(2)]:border-t-0 [&:nth-child(2)]:pt-0 md:border-t-0 md:px-5 md:pt-0"
                >
                  <StatCounter
                    raw={t(stat.value, locale)}
                    fa={fa}
                    className="font-display block text-[clamp(1.9rem,3.4vw,3rem)] tabular text-[#8fd0c4]"
                  />
                  <p className="mt-2.5 text-caption text-white/55">{t(stat.label, locale)}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= act II — the article ================= */}
      <section className="container-x px-5 pb-14 pt-14 sm:px-8 md:px-10 md:pt-20">
        <Chapter index={fa ? "۰۱" : "01"} title={fa ? "دربارهٔ راضیه" : "About Razieh"} />

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-14">
          {/* the reading column */}
          <div className="min-w-0 lg:col-span-7 xl:col-span-8">
            {/* lead — the opening word floats, set large in jade: the
                editorial device works in both scripts without splitting a
                Persian letter away from its word */}
            <Reveal>
              {(() => {
                const lead = t(p.bio[0], locale);
                const cut = lead.indexOf(" ");
                const opening = cut > 0 ? lead.slice(0, cut) : lead;
                const rest = cut > 0 ? lead.slice(cut) : "";
                return (
                  <p className="text-[clamp(1.125rem,1.5vw,1.3rem)] leading-[1.95] text-foreground">
                    <span
                      className="float-start me-3 mt-1 text-[clamp(2.1rem,3vw,2.75rem)] leading-[1.05] text-accent"
                      style={{ fontFamily: fa ? "var(--font-fa-display)" : "var(--font-serif)" }}
                    >
                      {opening}
                    </span>
                    {rest}
                  </p>
                );
              })()}
            </Reveal>

            {/* the rest of the biography */}
            <Reveal delay={80} className="prose-ra mt-6 text-justify">
              {p.bio.slice(1).map((paragraph) => (
                <p key={paragraph.en}>{t(paragraph, locale)}</p>
              ))}
            </Reveal>

            {/* actions */}
            <Reveal delay={120} className="mt-9 flex flex-wrap gap-3">
              <Button href="#works" variant="primary">
                {t(p.ctaWorks, locale)}
              </Button>
              <Button href={href(locale, "/start")} variant="outline">
                {t(p.ctaStart, locale)}
              </Button>
            </Reveal>
          </div>

          {/* ---------- the dossier rail: disciplines + signature, sticky ---------- */}
          <aside className="lg:col-span-5 xl:col-span-4">
            <div className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
              <Reveal delay={60}>
                <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
                  <p className="text-label text-muted">{t(p.expertiseLabel, locale)}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {p.disciplines.map((d) => (
                      <span
                        key={d.en}
                        className="rounded-full border border-border bg-background-secondary px-3.5 py-1.5 text-caption text-foreground-secondary"
                      >
                        {t(d, locale)}
                      </span>
                    ))}
                  </div>

                  <div className="mt-6 border-t border-border pt-5">
                    <div className="flex items-center gap-4">
                      <div className="min-w-0">
                        <p className="font-display text-h4">{name}</p>
                        <p className="mt-1 text-caption text-muted">{t(p.signatureRole, locale)}</p>
                      </div>
                      <span
                        className="ms-auto text-h3 text-accent/40"
                        style={{ fontFamily: "var(--font-serif)", letterSpacing: "0.18em" }}
                      >
                        {p.monogram}
                      </span>
                    </div>
                  </div>
                </div>
              </Reveal>
            </div>
          </aside>
        </div>
      </section>

      {/* ================= act III — the path on a line ================= */}
      <section className="border-y border-border bg-background-secondary">
        <div className="container-x py-14">
          <Chapter index={fa ? "۰۲" : "02"} title={t(p.timelineTitle, locale)} />

          <ol className="relative mt-9 grid gap-9 md:grid-cols-4 md:gap-6">
            {/* the rail: vertical on mobile, horizontal on desktop */}
            <span aria-hidden className="absolute bottom-0 start-[4.5px] top-3 w-px bg-border md:hidden" />
            <span aria-hidden className="absolute inset-x-0 top-[5px] hidden h-px bg-border md:block" />

            {p.timeline.map((milestone, index) => (
              <li key={milestone.period.en} className="relative ps-6 md:ps-0">
                <span
                  aria-hidden
                  className="absolute start-0 top-[6px] h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-background-secondary md:hidden"
                />
                <span
                  aria-hidden
                  className="mb-4 hidden h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-background-secondary md:block"
                />
                <p className="text-label tabular text-accent">
                  {t(milestone.period, locale)}
                  <span className="ms-2 text-accent/40">{fa ? ["۰۱", "۰۲", "۰۳", "۰۴"][index] : `0${index + 1}`}</span>
                </p>
                <h4 className="mt-3 font-display text-h4">{t(milestone.title, locale)}</h4>
                <p className="mt-2 text-body-sm text-foreground-secondary">{t(milestone.text, locale)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ================= act IV — at a glance ================= */}
      <section className="container-x px-5 pb-16 pt-14 sm:px-8 md:px-10">
        <Chapter index={fa ? "۰۳" : "03"} title={t(p.factsTitle, locale)} />

        {/* the facts as editorial rows: label, value, one hairline each */}
        <dl className="mt-8 grid gap-x-14 md:grid-cols-2">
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

        {/* the wide jade bridge back to the gallery */}
        <Reveal className="mt-10 flex flex-col gap-4 rounded-2xl bg-accent px-6 py-5 text-accent-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-label text-white/75">{t(p.personalPortfolio.label, locale)}</p>
            <p className="mt-2 text-body-sm text-white/85">{t(p.personalPortfolio.note, locale)}</p>
          </div>
          <a
            href={personalHref}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-white px-5 text-[13px] font-semibold text-accent transition-colors hover:bg-white/90 sm:self-center"
          >
            {fa ? "دیدن آثار منتخب" : "See selected works"}
          </a>
        </Reveal>
      </section>
    </>
  );
}

/** Closing band: how to work with the atelier and its founder. */
export function PortfolioCollaboration({ locale, copy = {} }: { locale: Locale; copy?: PageSectionCopy }) {
  const c = RAZIEH_PROFILE.collaboration;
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
                href={link.path}
                className="inline-flex items-center justify-center rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:border-foreground"
              >
                {t(link.label, locale)}
              </a>
            ) : (
              <Button key={link.path} href={href(locale, link.path)} variant="outline" size="sm">
                {t(link.label, locale)}
              </Button>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
