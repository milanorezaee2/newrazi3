import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * The portfolio is the front door of the two-page site: visitors meet the work
 * first and continue to the academy. The locale root therefore forwards to the
 * portfolio.
 */
export default function LocaleIndexPage(): never {
  redirect("/portfolio");
}
