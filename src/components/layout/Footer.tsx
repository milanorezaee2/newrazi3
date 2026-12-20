"use client";

import Link from "next/link";
import SiteImage from "@/components/ui/SiteImage";
import { ArrowUpRight, Files, Mail, Shield } from "lucide-react";
import { ChannelIcon } from "@/components/contact/ChannelIcon";
import {
  channelHref,
  isSocialLive,
  liveChannels,
  resolveSocials,
  socialHref,
  SOCIAL_NETWORKS,
  type ContactSettings,
} from "@/lib/contact";
import { useLocale } from "@/components/providers/AppProviders";
import { isoToJalali } from "@/lib/jalali";
import { href } from "@/lib/utils";
import { DEFAULT_FOOTER_CONTENT, portfolioContentHref, resolveFooterContent, splitFooterWordmark, type FooterContent } from "@/lib/portfolio-page-content";
import { Logo } from "@/components/layout/Logo";

/**
 * The site's closing page.
 *
 * A footer is the last surface a visitor scrolls over, so it is treated as one:
 * an ink-dark panel of its own, sitting under the light pages above it, with
 * its own colour, its own geometry and its own rhythm. The page ends by
 * *closing*, not by stopping.
 *
 * Layers, back to front:
 *   1. the ink ground — a deep vertical gradient plus two warm/cool glows;
 *   2. a girih tile lattice drawn in SVG data-URI, faded out by a mask;
 *   3. a hairline gold rule and the invited action;
 *   4. four real columns of doors (the studio, its work, the academy, contact),
 *      fed by categories the server resolved from published content;
 *   5. the wordmark drawn as a wide engraving, then the signature and the
 *      small print.
 *
 * Colour lives in the stylesheet as `--ft-*` tokens scoped to `.site-footer`,
 * so the panel keeps its own identity in both light and dark themes.
 */


type Door = { label: string; href: string };
/** One real category of the site, as the server already resolved it. */
export type FooterCategory = { slug: string; name: string };

export function Footer({
  portfolioCategories = [],
  academyCategories = [],
  contact,
  settings,
}: {
  portfolioCategories?: FooterCategory[];
  academyCategories?: FooterCategory[];
  /** Channels chosen in the panel's «ارتباط با ما» tab; empty falls back to email. */
  contact?: ContactSettings;
  /** Editorial strings/logo configured from Page management → Portfolio → Sections. */
  settings?: FooterContent;
} = {}) {
  const { locale } = useLocale();
  const fa = locale === "fa";
  const footerCopy = resolveFooterContent(settings);
  const footerLogoWords = splitFooterWordmark(footerCopy.wordmark);
  const year = new Date().getFullYear();
  const jalaliYear = isoToJalali(new Date().toISOString())?.jy ?? 1404;

  /*
   * The social row is the panel's ten slots — nothing hard-coded, nothing from
   * an environment variable. Empty until the owner fills a link in the panel.
   */
  const socials = resolveSocials(contact)
    .filter(isSocialLive)
    .map((row) => ({
      network: row.network,
      label: row.label?.trim() || SOCIAL_NETWORKS.find((entry) => entry.network === row.network)?.label || row.network,
      href: socialHref(row),
    }))
    .filter((row) => row.href);

  const categoryDoors = (path: string, list: FooterCategory[]): Door[] =>
    list.slice(0, 3).map((category) => ({
      label: category.name,
      href: href(locale, `${path}/category/${category.slug}`),
    }));

  /*
   * The contact column is fed by the panel: whichever channels are switched on
   * and filled in, in the owner's order, with email as the floor so the column
   * is never empty.
   */
  const liveContactDoors = liveChannels(contact, "footer")
    .map((channel) => ({ label: channel.label, href: channelHref(channel, contact?.defaultMessage) }))
    .filter((door) => door.href)
    .slice(0, 3);
  const contactDoors: Door[] = liveContactDoors.length
    ? liveContactDoors
    : [{ label: footerCopy.contactEmail, href: `mailto:${footerCopy.contactEmail}` }];

  const legacyColumns: { index: string; title: string; doors: Door[] }[] = [
    {
      index: "۰۱",
      title: footerCopy.studioColumnTitle[locale],
      doors: [
        { label: footerCopy.studioPortfolioLabel[locale], href: href(locale, "/portfolio") },
        { label: footerCopy.studioStartLabel[locale], href: href(locale, "/start") },
        { label: footerCopy.signInLabel[locale], href: href(locale, "/login") },
      ],
    },
    {
      index: "۰۲",
      title: footerCopy.worksColumnTitle[locale],
      doors: [
        { label: footerCopy.allWorksLabel[locale], href: href(locale, "/portfolio") },
        ...categoryDoors("/portfolio", portfolioCategories),
      ],
    },
    {
      index: "۰۳",
      title: footerCopy.academyColumnTitle[locale],
      doors: [
        { label: footerCopy.allCoursesLabel[locale], href: href(locale, "/academy") },
        ...(academyCategories.length
          ? categoryDoors("/academy", academyCategories)
          : [{ label: footerCopy.eventsLabel[locale], href: `${href(locale, "/academy")}#courses` }]),
      ],
    },
    {
      index: "۰۴",
      title: footerCopy.contactColumnTitle[locale],
      doors: contactDoors,
    },
  ];
  const columns = footerCopy.columns
    ? footerCopy.columns.map((column, index) => ({
        index: String(index + 1).padStart(2, "0").replace(/\d/g, (digit) => Number(digit).toLocaleString("fa-IR")),
        title: column.title[locale],
        doors: column.links.map((link) => ({
          label: link.label[locale],
          href: portfolioContentHref(locale, link.href, "/portfolio", true),
        })),
      }))
    : legacyColumns;

  return (
    <footer className="site-footer" dir={fa ? "rtl" : "ltr"}>
      <div className="site-footer__lattice" aria-hidden="true" />
      <div className="site-footer__glow site-footer__glow--warm" aria-hidden="true" />
      <div className="site-footer__glow site-footer__glow--cool" aria-hidden="true" />

      <div className="container-x site-footer__inner">
        {/* ── The invitation: the page's last sentence, and the way out ── */}
        <div className="site-footer__invite">
          <div className="site-footer__invite-copy">
            <p className="site-footer__eyebrow">
              <span aria-hidden="true" />
              {footerCopy.invitationEyebrow[locale]}
            </p>
            <h2 className="site-footer__title">
              {footerCopy.invitationTitle[locale]}
            </h2>
            <p className="site-footer__lede">
              {footerCopy.invitationText[locale]}
            </p>
          </div>

          <div className="site-footer__actions">
            <Link href={portfolioContentHref(locale, footerCopy.primaryHref, "/start")} className="site-footer__cta">
              <span>{footerCopy.primaryLabel[locale]}</span>
              <ArrowUpRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
            </Link>
            <Link href={portfolioContentHref(locale, footerCopy.secondaryHref, "/academy")} className="site-footer__ghost">
              <span>{footerCopy.secondaryLabel[locale]}</span>
            </Link>
          </div>
        </div>

        {/* ── The four columns of doors ── */}
        <div className="site-footer__grid">
          <div className="site-footer__brand">
            <Link href={href(locale, "/")} className="site-footer__brand-link" aria-label={footerCopy.wordmark}>
              {footerCopy.logoSrc === DEFAULT_FOOTER_CONTENT.logoSrc ? (
                <Logo motion name={footerLogoWords.name} studio={footerLogoWords.studio} ariaLabel={footerCopy.wordmark} className="text-[17px]" />
              ) : footerCopy.logoSrc ? (
                <SiteImage src={footerCopy.logoSrc} alt="" width={137} height={35} className="site-footer__logo-image" />
              ) : null}
            </Link>
            <p className="site-footer__about">{footerCopy.brandDescription[locale]}</p>
            <div className="site-footer__social-row">
              {socials.map((s, index) => (
                <a
                  key={s.label}
                  href={s.href}
                  target={s.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel={s.href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                  aria-label={s.label}
                  title={s.label}
                  data-brand={s.network}
                  className="site-footer__social-link social-btn social-pop"
                  style={{ animationDelay: `${index * 0.07}s` }}
                >
                  <ChannelIcon kind={s.network} className="h-10 w-10" />
                </a>
              ))}
            </div>
          </div>

          {columns.map((column) => (
            <nav key={column.title} className="site-footer__column" aria-label={column.title}>
              <p className="site-footer__column-title">
                <span className="site-footer__column-index" aria-hidden="true">{column.index}</span>
                {column.title}
              </p>
              <ul className="site-footer__door-list">
                {column.doors.map((door) => (
                  <li key={`${column.title}-${door.href}-${door.label}`}>
                    <Link href={door.href} className="site-footer__door" dir={door.href.startsWith("mailto:") ? "ltr" : undefined}>
                      <span className="site-footer__door-label">{door.label}</span>
                      <span className="site-footer__door-rule" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Official trust marks and licences are intentionally empty slots until real credentials are supplied. */}
        <section className="site-footer__trust" aria-label={footerCopy.trustHeading[locale]}>
          <div className="site-footer__trust-heading">
            <h3>{footerCopy.trustHeading[locale]}</h3>
            <span aria-hidden="true" />
          </div>
          <div className="site-footer__trust-grid">
            <div className="site-footer__trust-card site-footer__trust-card--seal">
              <span className="site-footer__trust-emblem site-footer__trust-emblem--seal" aria-hidden="true">
                <Shield className="h-6 w-6" />
              </span>
              <span className="site-footer__trust-copy">
                <strong>{footerCopy.trustMarkTitle[locale]}</strong>
                <small>{footerCopy.trustMarkDescription[locale]}</small>
              </span>
              <span className="site-footer__trust-corner" aria-hidden="true" />
            </div>
            <div className="site-footer__trust-card site-footer__trust-card--documents">
              <span className="site-footer__trust-emblem site-footer__trust-emblem--document" aria-hidden="true">
                <Files className="h-6 w-6" />
              </span>
              <span className="site-footer__trust-copy">
                <strong>{footerCopy.permitsTitle[locale]}</strong>
                <small>{footerCopy.permitsDescription[locale]}</small>
              </span>
              <span className="site-footer__trust-corner" aria-hidden="true" />
            </div>
          </div>
        </section>

        {/* ── The engraving: the name, drawn wide ── */}
        <div className="site-footer__wordmark" aria-hidden="true">
          <span>{footerCopy.wordmark}</span>
        </div>

        {/* ── Signature, controls, small print ── */}
        <div className="site-footer__bottom">
          <div className="site-footer__signature">
            <p className="site-footer__signature-name">{footerCopy.signatureName[locale]}</p>
            <p className="site-footer__signature-role">{footerCopy.signatureRole[locale]}</p>
          </div>

          <div className="site-footer__controls">
            <a href={`mailto:${footerCopy.contactEmail}`} className="site-footer__control" dir="ltr">
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>{footerCopy.contactEmail}</span>
            </a>
          </div>
        </div>

        <div className="site-footer__fineprint">
          <p>
            © {year}
            {fa && <> · {jalaliYear.toLocaleString("fa-IR")}</>} {footerCopy.copyrightText[locale]}
          </p>
          <p>{footerCopy.location[locale]}</p>
        </div>
      </div>
    </footer>
  );
}
