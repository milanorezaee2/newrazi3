/**
 * همان تصویر عمومی محتوا که PHP و بیلد انجام می‌دهند — نسخهٔ مرورگر.
 * منبع اصلی: scripts/public-content.mjs و api/lib/content.php
 * بدون این، هنگام ذخیره از پنل، فیلدهای خصوصی به جدول عمومی می‌رفتند.
 */
type AnyRecord = Record<string, unknown> & { [key: string]: unknown };

const PUBLIC_ARTIST_FIELDS = [
  "id", "slug", "name", "profession", "bio", "avatar", "cover", "location",
  "social", "featured", "tags", "followers", "rating", "reviewsCount",
  "acceptsCommissions", "commissionNotice",
];

const list = (value: unknown): AnyRecord[] => (Array.isArray(value) ? (value as AnyRecord[]) : []);

function isPublicArtist(artist: AnyRecord) {
  return artist.status ? artist.status === "approved" : !artist.userId;
}

function publicArtist(artist: AnyRecord) {
  const safe: AnyRecord = {};
  for (const key of PUBLIC_ARTIST_FIELDS) {
    if (artist[key] !== undefined) safe[key] = artist[key];
  }
  if (Array.isArray(artist.services)) {
    safe.services = (artist.services as AnyRecord[]).filter((service) => service.active !== false);
  }
  return safe;
}

export function publicSiteContent(site: unknown): AnyRecord {
  const source = (site ?? {}) as AnyRecord;
  const publicArtists = list(source.artists).filter(isPublicArtist);
  const publicIds = new Set(publicArtists.map((artist) => String(artist.id)));
  const available = (id: unknown) => !id || publicIds.has(String(id));

  const result: AnyRecord = {
    ...source,
    artists: publicArtists.map(publicArtist),
    patterns: list(source.patterns).filter(
      (item) => available(item.artistId) && String(item.status ?? "published") === "published",
    ),
    products: list(source.products).filter((item) => available(item.artistId)),
    portfolios: list(source.portfolios).filter((item) => available(item.artistId)),
    education: list(source.education).filter((item) => available(item.authorId)),
    stories: list(source.stories).filter((item) => available(item.artistId)),
  };

  delete result.financialConfig;
  delete result.payment;

  result.education = (result.education as AnyRecord[]).map((item) => {
    if (!Array.isArray(item.videoFiles)) return item;
    return {
      ...item,
      videoFiles: (item.videoFiles as AnyRecord[]).map((video) => {
        const safe: AnyRecord = { ...video };
        delete safe.storageKey;
        if (video.id) safe.url = `/api/academy/videos/${encodeURIComponent(String(video.id))}`;
        return safe;
      }),
    };
  });

  if (Array.isArray(result.library)) {
    result.library = (result.library as AnyRecord[]).map((book) => ({ ...book, storageKey: "server-protected" }));
  }
  return result;
}
