import type { MetadataRoute } from "next";
import { publicEducationItems } from "@/lib/academy/publication";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import { getContent } from "@/lib/data/store";
import { SEO_SITE_URL, URL_BUILDERS } from "@/lib/seo/sitemap-paths";

/**
 * sitemap.xml — every public address, exactly once.
 *
 * What is in it:
 *   · the three stable pages (portfolio, academy, start),
 *   · every published work and every published course,
 *   · every category that actually holds content, as its own path.
 *
 * What is not: login, signup, admin, api, and any `?query` address.
 * The site is Persian only, so every address here is a single clean path —
 * no `/fa` prefix and no hreflang pair pointing at a language that is gone.
 */

/** The three stable pages; items and categories are added from content. */
const STATIC_PAGES = ["/portfolio", "/academy", "/start"] as const;

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await getContent();
  const education = publicEducationItems(content.education);
  const portfolios = content.portfolios.filter((item) => isStudioPortfolio(item) && isPublishedPortfolio(item));

  /* Categories that hold at least one published item; empty ones would be thin pages. */
  const academyCategories = content.categories.filter((category) =>
    education.some((item) => item.categoryId === category.id),
  );
  const portfolioCategories = content.categories.filter((category) =>
    portfolios.some((item) => item.categoryId === category.id),
  );

  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  /* One Persian address per page; the site no longer has a second language. */
  const push = (path: string, priority: number, changeFrequency: "daily" | "weekly" | "monthly") => {
    entries.push({
      url: `${SEO_SITE_URL}${URL_BUILDERS.url("fa", path)}`,
      lastModified,
      changeFrequency,
      priority,
    });
  };

  const priorities: Record<(typeof STATIC_PAGES)[number], number> = { "/portfolio": 1, "/academy": 0.9, "/start": 0.6 };
  for (const path of STATIC_PAGES) {
    push(path, priorities[path], path === "/start" ? "monthly" : "weekly");
  }

  for (const category of academyCategories) push(URL_BUILDERS.categoryPath("academy", category.slug), 0.7, "weekly");
  for (const category of portfolioCategories) push(URL_BUILDERS.categoryPath("portfolio", category.slug), 0.7, "weekly");

  for (const item of education) push(URL_BUILDERS.itemPath("academy", item.slug), 0.7, "monthly");
  for (const item of portfolios) push(URL_BUILDERS.itemPath("portfolio", item.slug), 0.7, "monthly");

  return entries;
}
