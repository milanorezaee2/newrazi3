import type { Locale } from "@/lib/i18n/types";
import type { Testimonial } from "@/lib/types";
import { localizedCopy, type PageSectionCopy } from "@/lib/page-settings";
import { Star } from "lucide-react";
import { EditorialSectionHeading } from "@/components/ui/EditorialSectionHeading";

function label(value: { fa: string; en: string } | undefined, locale: Locale): string {
  if (!value) return "";
  return (locale === "fa" ? value.fa : value.en) || value.fa || value.en || "";
}

/**
 * Student quotes, managed from the admin panel. Renders nothing until an
 * administrator adds a real quote, so the page never shows invented proof.
 */
export function Testimonials({
  testimonials,
  locale,
  slug,
  copy = {},
  className = "",
}: {
  testimonials?: Testimonial[];
  locale: Locale;
  /** When set, quotes tied to this course are preferred. */
  slug?: string;
  /** Optional heading overrides from the pages panel. */
  copy?: PageSectionCopy;
  className?: string;
}) {
  const fa = locale === "fa";
  const all = (testimonials ?? []).filter((item) => label(item.quote, locale));
  if (!all.length) return null;

  const forCourse = slug ? all.filter((item) => item.educationSlug === slug) : [];
  const generic = all.filter((item) => !item.educationSlug && item.featured !== false);
  const list = (forCourse.length ? [...forCourse, ...generic] : generic.length ? generic : all).slice(0, 3);
  if (!list.length) return null;

  return (
    <>
      <EditorialSectionHeading
        locale={locale}
        index={6}
        eyebrow={localizedCopy(copy, "eyebrow", locale, fa ? "از زبان هنرجویان" : "In their words")}
        secondaryEyebrow={localizedCopy(copy, "eyebrow", fa ? "en" : "fa", fa ? "In their words" : "از زبان هنرجویان")}
        title={localizedCopy(copy, "title", locale, fa ? "نتیجه‌ی واقعی، از زبان کسانی که گذراندند" : "Real outcomes, from the people who took it")}
        description={localizedCopy(copy, "description", locale, "")}
      />
      <section data-plate className={`section-plate container-x px-5 pb-20 pt-10 sm:px-8 md:px-10 ${className ?? ""}`}>
      <div className="grid gap-5 md:grid-cols-3">
        {list.map((item) => (
          <figure key={item.id} className="flex h-full flex-col rounded-xl border border-border bg-surface p-5">
            {typeof item.rating === "number" && item.rating > 0 && (
              <div className="flex items-center gap-0.5" aria-label={fa ? `${item.rating} از ۵` : `${item.rating} out of 5`}>
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star
                    key={index}
                    className={index < Math.min(5, Math.round(item.rating!)) ? "h-3.5 w-3.5 fill-accent text-accent" : "h-3.5 w-3.5 text-border"}
                  />
                ))}
              </div>
            )}
            <blockquote className="mt-3 text-body-sm leading-7 text-foreground">
              &ldquo;{label(item.quote, locale)}&rdquo;
            </blockquote>
            <figcaption className="mt-auto pt-4 text-caption text-foreground-secondary">
              <span className="block font-medium text-foreground">{item.name}</span>
              {label(item.course, locale) && <span className="block">{label(item.course, locale)}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
      </section>
    </>
  );
}
