import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Locale } from "@/lib/i18n/types";
import { cn, faNum } from "@/lib/utils";

/** Editorial masthead shared by academy sections, following the portfolio's ruled heading system. */
export function EditorialSectionHeading({
  locale,
  index,
  eyebrow,
  secondaryEyebrow,
  title,
  description,
  href,
  hrefLabel,
  className,
  id,
}: {
  locale: Locale;
  index: number;
  eyebrow: string;
  secondaryEyebrow?: string;
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  className?: string;
  id?: string;
}) {
  const fa = locale === "fa";
  const number = fa ? faNum(String(index).padStart(2, "0")) : String(index).padStart(2, "0");

  return (
    <section
      id={id}
      data-plate
      className={cn("public-section-heading container-x relative scroll-mt-[calc(var(--header-h)+1rem)] px-5 pb-12 pt-16 sm:px-8 md:px-10", className)}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-[5.5rem] start-[-1rem] hidden select-none text-[10rem] leading-none text-transparent lg:block"
        style={{ fontFamily: "var(--font-serif)", WebkitTextStroke: "1.5px rgba(15,109,97,0.20)" }}
      >
        {number}
      </span>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <p className="flex items-center gap-3 text-label text-accent">
          <span className="inline-block h-px w-6 bg-accent/60" />
          {eyebrow}
        </p>
        {secondaryEyebrow && (
          <p className="hidden text-label text-muted sm:block" dir={fa ? "ltr" : "rtl"}>
            {secondaryEyebrow}
          </p>
        )}
      </div>

      <div className="relative z-10 mt-9 grid gap-7 lg:grid-cols-12 lg:gap-12">
        <h2 className="text-balance font-display text-[clamp(2rem,4.6vw,4.25rem)] leading-[1.15] lg:col-span-7">
          {title}
        </h2>
        <div className={cn("public-section-description max-w-2xl text-body-lg leading-relaxed text-foreground-secondary lg:col-span-5 lg:max-w-none lg:self-end lg:border-s lg:border-border lg:ps-8", !description && !href && "hidden lg:block")}>
          {description && <p>{description}</p>}
          {href && hrefLabel && (
            <Link href={href} className="group mt-4 inline-flex items-center gap-2 border-b border-transparent pb-0.5 text-sm font-medium text-foreground transition-colors hover:border-current">
              {hrefLabel}
              <ArrowUpRight className="h-4 w-4 rtl-flip arrow-shift" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
