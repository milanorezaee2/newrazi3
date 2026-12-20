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

const EMAIL = "hello@rosieatelier.com";

type Door = { label: string; href: string };
/** One real category of the site, as the server already resolved it. */
export type FooterCategory = { slug: string; name: string };

export function Footer({
  portfolioCategories = [],
  academyCategories = [],
  contact,
}: {
  portfolioCategories?: FooterCategory[];
  academyCategories?: FooterCategory[];
  /** Channels chosen in the panel's «ارتباط با ما» tab; empty falls back to email. */
  contact?: ContactSettings;
} = {}) {
  const { locale, dict } = useLocale();
  const fa = locale === "fa";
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
    : [{ label: EMAIL, href: `mailto:${EMAIL}` }];

  const columns: { index: string; title: string; doors: Door[] }[] = [
    {
      index: "۰۱",
      title: fa ? "آتلیه" : "Studio",
      doors: [
        { label: fa ? "پورتفولیو" : "Portfolio", href: href(locale, "/portfolio") },
        { label: fa ? "شروع همکاری" : "Start a project", href: href(locale, "/start") },
        { label: fa ? "ورود / ثبت‌نام" : "Sign in", href: href(locale, "/login") },
      ],
    },
    {
      index: "۰۲",
      title: fa ? "آثار" : "Works",
      doors: [
        { label: fa ? "همهٔ پروژه‌ها" : "All projects", href: href(locale, "/portfolio") },
        ...categoryDoors("/portfolio", portfolioCategories),
      ],
    },
    {
      index: "۰۳",
      title: fa ? "آکادمی" : "Academy",
      doors: [
        { label: fa ? "همهٔ دوره‌ها" : "All courses", href: href(locale, "/academy") },
        ...(academyCategories.length
          ? categoryDoors("/academy", academyCategories)
          : [{ label: fa ? "کارگاه‌ها و وبینارها" : "Workshops & webinars", href: `${href(locale, "/academy")}#courses` }]),
      ],
    },
    {
      index: "۰۴",
      title: fa ? "ارتباط" : "Contact",
      doors: contactDoors,
    },
  ];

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
              {fa ? "آتلیه · آکادمی" : "Studio · Academy"}
            </p>
            <h2 className="site-footer__title">
              {fa ? "بیایید یک سطح تازه بسازیم." : "Let's make a new surface."}
            </h2>
            <p className="site-footer__lede">
              {fa
                ? "طرح سفارشی، همکاری با برند، یا یادگیری طراحی پترن — یک پیام کافی است."
                : "A bespoke design, a brand collaboration, or learning pattern design — one message is enough."}
            </p>
          </div>

          <div className="site-footer__actions">
            <Link href={href(locale, "/start")} className="site-footer__cta">
              <span>{fa ? "شروع همکاری" : "Start a project"}</span>
              <ArrowUpRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
            </Link>
            <Link href={href(locale, "/academy")} className="site-footer__ghost">
              <span>{fa ? "دیدن آکادمی" : "Visit the academy"}</span>
            </Link>
          </div>
        </div>

        {/* ── The four columns of doors ── */}
        <div className="site-footer__grid">
          <div className="site-footer__brand">
            <Link href={href(locale, "/")} className="site-footer__brand-link" aria-label={dict.brand}>
              <SiteImage src="/images/brand/rosy-atelier-lockup-filled.png" alt="" width={127} height={34} className="site-footer__logo-image" />
            </Link>
            <p className="site-footer__about">
              {fa
                ? "آتلیه و آکادمی رزی — طراحی پترن و پارچه، اجرا روی سطح، و آموزش آن؛ از اسکیس تا انتشار."
                : "The Rosie studio and academy — pattern and textile design, realised on surfaces, and the teaching of it, from sketch to publication."}
            </p>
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
                    <Link href={door.href} className="site-footer__door" dir={door.label === EMAIL ? "ltr" : undefined}>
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
        <section className="site-footer__trust" aria-label={fa ? "نمادها و مجوزها" : "Trust marks and licences"}>
          <div className="site-footer__trust-heading">
            <h3>{fa ? "نمادها و مجوزها" : "Trust marks & licences"}</h3>
            <span aria-hidden="true" />
          </div>
          <div className="site-footer__trust-grid">
            <div className="site-footer__trust-card site-footer__trust-card--seal">
              <span className="site-footer__trust-emblem site-footer__trust-emblem--seal" aria-hidden="true">
                <Shield className="h-6 w-6" />
              </span>
              <span className="site-footer__trust-copy">
                <strong>{fa ? "نماد اعتماد الکترونیکی · اینماد" : "eNAMAD electronic trust mark"}</strong>
                <small>{fa ? "محل درج نماد و شناسهٔ رسمی" : "Official badge and verification ID placement"}</small>
              </span>
              <span className="site-footer__trust-corner" aria-hidden="true" />
            </div>
            <div className="site-footer__trust-card site-footer__trust-card--documents">
              <span className="site-footer__trust-emblem site-footer__trust-emblem--document" aria-hidden="true">
                <Files className="h-6 w-6" />
              </span>
              <span className="site-footer__trust-copy">
                <strong>{fa ? "مجوزها و گواهی‌های دیگر" : "Other permits & certificates"}</strong>
                <small>{fa ? "محل نمایش مدارک رسمی کسب‌وکار" : "Business permit display area"}</small>
              </span>
              <span className="site-footer__trust-corner" aria-hidden="true" />
            </div>
          </div>
        </section>

        {/* ── The engraving: the name, drawn wide ── */}
        <div className="site-footer__wordmark" aria-hidden="true">
          <span>Rosy Atelie</span>
        </div>

        {/* ── Signature, controls, small print ── */}
        <div className="site-footer__bottom">
          <div className="site-footer__signature">
            <p className="site-footer__signature-name">{fa ? "راضیه خیری‌پور" : "Razieh Kheiripour"}</p>
            <p className="site-footer__signature-role">
              {fa ? "بنیان‌گذار آتلیه رزی · طراح پترن" : "Founder, Rosie Atelier · Pattern designer"}
            </p>
          </div>

          <div className="site-footer__controls">
            <a href={`mailto:${EMAIL}`} className="site-footer__control" dir="ltr">
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>{EMAIL}</span>
            </a>
          </div>
        </div>

        <div className="site-footer__fineprint">
          <p>
            © {year}
            {fa && <> · {jalaliYear.toLocaleString("fa-IR")}</>} {dict.brand} — {dict.footer.rights}
          </p>
          <p>{fa ? "تهران · ساخت آتلیه رزی" : "Tehran · Made at Rosie Atelier"}</p>
        </div>
      </div>
    </footer>
  );
}
