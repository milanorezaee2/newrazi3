/**
 * The path builders the sitemap needs, re-exported without the client-facing
 * metadata types. `src/lib/seo/urls.ts` stays the one implementation.
 */
export { SEO_SITE_URL, absoluteUrl, categoryPath, cleanSlug, itemPath, url } from "./urls";

import * as urls from "./urls";

export const URL_BUILDERS = {
  url: urls.url,
  itemPath: urls.itemPath,
  categoryPath: urls.categoryPath,
};
