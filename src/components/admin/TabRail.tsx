"use client";

/**
 * TabRail — the one way tabs are drawn in this console.
 *
 * Tabs are a vertical rail, never a horizontal strip: the rail stays put while
 * the panel beside it scrolls, every tab keeps its own counter and its own
 * description, and the same component is used on every admin page so the three
 * intake streams, the academy sections, the banner kinds and the page editor's
 * tabs all behave alike.
 *
 * Layout contract:
 *   <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
 *     <TabRail … />            ← sticky on lg, a 2-column grid on small screens
 *     <section>…panel…</section>
 *   </div>
 */

import Link from "next/link";
import { cn } from "@/lib/utils";

export interface TabRailItem<Id extends string> {
  id: Id;
  label: string;
  /** A line under the label: what lives behind this tab. */
  hint?: string;
  icon?: React.ReactNode;
  /** Optional counter drawn at the end of the row. */
  count?: number;
  /** Optional alert colour for the counter, e.g. pending work. */
  tone?: "neutral" | "warn" | "ok" | "muted";
  href?: string;
}

export function TabRail<Id extends string>({
  items,
  value,
  onChange,
  label,
  title,
  footer,
  className,
}: {
  items: TabRailItem<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  /** Accessible name of the tab list, e.g. «بخش‌های آکادمی». */
  label: string;
  /** Small heading above the list. */
  title?: string;
  /** Extra content pinned under the list — a link, a warning, an export. */
  footer?: React.ReactNode;
  className?: string;
}) {
  const toneClass = {
    neutral: "text-foreground bg-[#f1f4f8]",
    warn: "text-[#9a4c1e] bg-[#fdf3ec]",
    ok: "text-[#43603a] bg-[#f0f7ef]",
    muted: "text-muted/70 bg-transparent",
  } as const;

  return (
    <nav
      aria-label={label}
      className={cn(
        "overflow-hidden rounded-xl border border-[#e3e8ef] bg-white lg:sticky lg:top-4 lg:self-start",
        className,
      )}
    >
      {title && (
        <p className="border-b border-[#f2f4f7] bg-[#fafbfc] px-3 py-2 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted/70">
          {title}
        </p>
      )}

      <ul
        role="tablist"
        aria-orientation="vertical"
        className="grid grid-cols-2 gap-0.5 p-1.5 lg:grid-cols-1"
      >
        {items.map((item) => {
          const active = item.id === value;
          const body = (
            <>
              {item.icon && (
                <span className={cn("mt-0.5 shrink-0", active ? "text-accent" : "text-muted/55")}>
                  {item.icon}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block truncate text-[12.5px]",
                    active ? "font-semibold text-foreground" : "text-foreground-secondary",
                  )}
                >
                  {item.label}
                </span>
                {item.hint && (
                  <span className="mt-px block truncate text-[9.5px] leading-tight text-muted/85">
                    {item.hint}
                  </span>
                )}
              </span>
              {typeof item.count === "number" && (
                <span
                  className={cn(
                    "shrink-0 rounded px-1 py-0.5 text-[9.5px] font-bold tabular-nums",
                    active ? toneClass[item.tone ?? "neutral"] : toneClass.muted,
                  )}
                >
                  {item.count.toLocaleString("fa-IR")}
                </span>
              )}
            </>
          );

          const shell = cn(
            "flex w-full items-start gap-2 rounded-lg px-2 py-2 text-start transition-colors",
            active
              ? "bg-[#f4f6f9] shadow-[0_1px_2px_rgba(16,24,40,0.06)] ring-1 ring-[#e3e8ef]"
              : "hover:bg-[#f8fafc]",
          );

          return (
            <li key={item.id}>
              {item.href ? (
                <Link href={item.href} role="tab" aria-selected={active} className={shell}>
                  {body}
                </Link>
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChange(item.id)}
                  className={shell}
                >
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {footer && <div className="border-t border-[#eef1f5] bg-[#fafbfc] px-2.5 py-2">{footer}</div>}
    </nav>
  );
}
