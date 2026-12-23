import type { Locale } from "@/lib/i18n/types";

interface TrustWork {
  client: { fa: string; en: string };
  category?: { name: { fa: string; en: string } } | null;
}

const PRIVATE_CLIENTS = ["خصوصی", "private", "person"];

function label(value: { fa: string; en: string } | undefined, locale: Locale): string {
  if (!value) return "";
  return (locale === "fa" ? value.fa : value.en) || value.fa || value.en || "";
}

/**
 * One line of the ribbon: a static label, then an endless drift of names.
 * Short lists repeat more often so the strip always outruns its window —
 * otherwise the loop shows a bare stretch at the seam.
 */
function Ribbon({ label: ribbonLabel, items }: { label: string; items: string[] }) {
  const copies = items.length <= 3 ? 16 : items.length <= 8 ? 8 : 5;
  return (
    <div className="flex items-center gap-5">
      <span className="shrink-0 text-label text-accent">{ribbonLabel}</span>
      <div className="relative flex-1 overflow-hidden">
        <div className="flex w-max animate-[works-marquee_70s_linear_infinite] motion-reduce:animate-none">
          {Array.from({ length: copies }, (_, copyIndex) => (
            <ul key={copyIndex} aria-hidden={copyIndex > 0 || undefined} className="flex">
              {items.map((item, index) => (
                <li
                  key={`${item}-${index}`}
                  className="flex items-center gap-5 whitespace-nowrap pe-5 text-caption text-foreground-secondary"
                >
                  {item}
                  <span aria-hidden className="h-1.5 w-1.5 shrink-0 rotate-45 bg-accent/50" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Trust strip built only from facts already stored on the works: named clients
 * and design disciplines. No invented statistics. The roster runs as a calm
 * marquee ribbon between two hairlines.
 */
export function TrustBar({ works, locale }: { works: TrustWork[]; locale: Locale }) {
  const fa = locale === "fa";
  const clients = [...new Set(
    works
      .map((work) => ({
        fa: work.client.fa.trim(),
        en: work.client.en.trim(),
      }))
      .filter((client) => client.fa || client.en)
      .filter((client) => !PRIVATE_CLIENTS.some((word) => client.fa.toLowerCase().includes(word) || client.en.toLowerCase().includes(word)))
      .map((client) => label(client, locale)),
  )];
  const disciplines = [...new Set(works.map((work) => label(work.category?.name, locale)).filter(Boolean))];
  if (!clients.length && !disciplines.length) return null;

  return (
    <section data-plate className="public-trust-strip border-y border-border bg-background-secondary/60" aria-label={fa ? "کارفرمایان و حوزه‌ها" : "Clients and disciplines"}>
      <div className="container-x space-y-4 py-5">
        {clients.length > 0 && <Ribbon label={fa ? "کارفرمایان" : "Clients"} items={clients} />}
        {disciplines.length > 0 && <Ribbon label={fa ? "حوزه‌ها" : "Disciplines"} items={disciplines} />}
      </div>
    </section>
  );
}
