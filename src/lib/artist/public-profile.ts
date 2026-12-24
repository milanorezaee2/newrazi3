import type { Artist, Pattern, SiteContent } from "@/lib/types";

export function isPublicArtist(artist: Artist) {
  // Artists created from user accounts must be explicitly approved. Legacy
  // site-owned artists have no status/userId and remain public.
  return artist.status ? artist.status === "approved" : !artist.userId;
}

/**
 * A pattern is public only after an admin published it.
 *
 * Patterns without a status are legacy records that predate the review
 * workflow — they stay public, so enabling the workflow never hides the
 * existing catalogue. Artist submissions start as "pending_review" and only
 * an admin decision moves them to "published".
 */
export function isPublicPattern(pattern: Pattern) {
  return (pattern.status ?? "published") === "published";
}

/**
 * The artist fields needed by the public site. Keep this as an allow-list:
 * account ids, signup contact details, subscription/commission accounting and
 * client inquiries must never cross the public API boundary.
 */
const PUBLIC_ARTIST_FIELDS = [
  "id", "slug", "name", "profession", "bio", "avatar", "cover", "location",
  "social", "featured", "tags", "followers", "rating", "reviewsCount",
  "acceptsCommissions", "commissionNotice",
] as const;

/** Never serialize account information or client inquiries into public pages. */
export function publicArtist(artist: Artist): Artist {
  const safe = {} as Artist;
  for (const key of PUBLIC_ARTIST_FIELDS) {
    if (artist[key] !== undefined) {
      // The fields are all present on Artist; the indexed assignment is kept
      // explicit so adding a private field cannot accidentally expose it.
      Object.assign(safe, { [key]: artist[key] });
    }
  }
  safe.services = artist.services?.filter((service) => service.active !== false);
  return safe;
}

/** Remove non-public records and server-only fields from a public site document. */
export function publicSiteContent(site: SiteContent): SiteContent {
  const publicArtists = site.artists.filter(isPublicArtist);
  const publicArtistIds = new Set(publicArtists.map((artist) => artist.id));
  const isAvailable = (artistId: string | null | undefined) =>
    !artistId || publicArtistIds.has(artistId);

  const result: SiteContent = {
    ...site,
    artists: publicArtists.map(publicArtist),
    // Artist-owned patterns additionally need an admin publishing decision;
    // site-owned patterns (artistId === null) follow the same "published" rule.
    patterns: site.patterns.filter((item) => isAvailable(item.artistId) && isPublicPattern(item)),
    products: site.products.filter((item) => isAvailable(item.artistId)),
    portfolios: site.portfolios.filter((item) => isAvailable(item.artistId)),
    education: site.education.filter((item) => isAvailable(item.authorId)),
    stories: site.stories.filter((item) => isAvailable(item.artistId)),
  };

  // These settings are consumed by server-side enrollment/marketplace code,
  // not by the public React views. Do not send them to every visitor.
  delete result.financialConfig;
  delete result.payment;

  // A video's object key is private even when its protected playback URL is
  // public. The view layer creates that URL again when it enriches the item.
  result.education = result.education.map((item) => {
    if (!Array.isArray(item.videoFiles)) return item;
    return {
      ...item,
      videoFiles: item.videoFiles.map((video) => {
        const safe = { ...video };
        delete safe.storageKey;
        if (video.id) safe.url = `/api/academy/videos/${encodeURIComponent(video.id)}`;
        return safe;
      }),
    };
  });

  // The client uses this marker only to decide whether a shelf entry exists;
  // the actual private object key remains on the server.
  if (Array.isArray(result.library)) {
    result.library = result.library.map((book) => ({ ...book, storageKey: "server-protected" }));
  }

  return result;
}
