/**
 * Build-time projection used by the Vite offline fallback.
 *
 * Keep this projection in sync with src/lib/artist/public-profile.ts and
 * api/lib/content.php. It deliberately runs in Node, before the seed enters a
 * browser module graph; importing the raw admin seed into the client would
 * otherwise put private inquiries in the JavaScript bundle.
 */

const PUBLIC_ARTIST_FIELDS = [
  "id", "slug", "name", "profession", "bio", "avatar", "cover", "location",
  "social", "featured", "tags", "followers", "rating", "reviewsCount",
  "acceptsCommissions", "commissionNotice",
];

const array = (value) => Array.isArray(value) ? value : [];

function isPublicArtist(artist) {
  return artist.status ? artist.status === "approved" : !artist.userId;
}

function isPublicPattern(pattern) {
  return (pattern.status ?? "published") === "published";
}

export function publicArtist(artist) {
  const safe = {};
  for (const key of PUBLIC_ARTIST_FIELDS) {
    if (artist[key] !== undefined) safe[key] = artist[key];
  }
  if (Array.isArray(artist.services)) {
    safe.services = artist.services.filter((service) => service.active !== false);
  }
  return safe;
}

/** Same record-visibility rules as the TypeScript public projection. */
export function publicSiteContent(site) {
  const publicArtists = array(site.artists).filter(isPublicArtist);
  const publicArtistIds = new Set(publicArtists.map((artist) => artist.id));
  const isAvailable = (artistId) => !artistId || publicArtistIds.has(artistId);

  const result = {
    ...site,
    artists: publicArtists.map(publicArtist),
    patterns: array(site.patterns).filter((item) => isAvailable(item.artistId) && isPublicPattern(item)),
    products: array(site.products).filter((item) => isAvailable(item.artistId)),
    portfolios: array(site.portfolios).filter((item) => isAvailable(item.artistId)),
    education: array(site.education).filter((item) => isAvailable(item.authorId)),
    stories: array(site.stories).filter((item) => isAvailable(item.artistId)),
  };

  delete result.financialConfig;
  delete result.payment;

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

  if (Array.isArray(result.library)) {
    result.library = result.library.map((book) => ({ ...book, storageKey: "server-protected" }));
  }
  return result;
}

/** Merge the PHP seed defaults in the same order as normalize_stored_content(). */
function resolveContact(defaults, saved) {
  if (!defaults || !Array.isArray(defaults.channels)) return saved ?? {};
  if (!saved || !Array.isArray(saved.channels)) return defaults;

  const savedById = new Map(saved.channels.map((channel) => [String(channel.id), channel]));
  const keepOrder = Number(saved.version ?? 1) >= Number(defaults.version ?? 1);
  const defaultIds = new Set(defaults.channels.map((channel) => String(channel.id)));
  const channels = defaults.channels.map((channel) => {
    const stored = savedById.get(String(channel.id));
    if (!stored) return channel;
    return {
      ...channel,
      ...stored,
      order: keepOrder ? (stored.order ?? channel.order) : channel.order,
    };
  });
  for (const channel of saved.channels) {
    if (!defaultIds.has(String(channel.id))) channels.push(channel);
  }
  channels.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));

  return {
    ...defaults,
    ...saved,
    version: defaults.version ?? saved.version ?? 1,
    channels,
    socials: [...array(defaults.socials), ...array(saved.socials)],
  };
}

/**
 * Read the two seed documents without exposing the raw document to Vite.
 * `contentEnvelope` may be either the {etag,data} wrapper or a plain object.
 */
export function normalizeSeedContent(contentEnvelope, defaultsBundle) {
  const stored = contentEnvelope?.data && typeof contentEnvelope.data === "object"
    ? contentEnvelope.data
    : contentEnvelope ?? {};
  const defaults = defaultsBundle?.seedContent ?? {};
  const contact = resolveContact(defaultsBundle?.defaultContact, stored.contact);
  const pages = stored.pages ?? defaultsBundle?.defaultPages;
  return {
    ...defaults,
    ...stored,
    ...(contact && Object.keys(contact).length ? { contact } : {}),
    ...(pages ? { pages } : {}),
  };
}
