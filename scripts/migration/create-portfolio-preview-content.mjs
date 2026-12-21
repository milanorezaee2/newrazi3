import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PRIVATE_KEYS = /^(?:password|passwordHash|secret|token|accessToken|refreshToken|authorization|storageKey|meetLink|recordingUrl|recordingDownloadable|recordingPublic|webinarStream|serviceRoleKey|apiSecret)$/i;
const isPublished = (item) => (item?.draftStatus === undefined || item.draftStatus === "published") && (!item?.publishAt || !Number.isFinite(Date.parse(item.publishAt)) || Date.parse(item.publishAt) <= Date.now());
const scrub = (value) => {
  if (Array.isArray(value)) return value.map(scrub);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !PRIVATE_KEYS.test(key)).map(([key, item]) => [key, scrub(item)]));
};

const emptyPreviewContent = () => ({
  artists: [], categories: [], portfolioCategories: [], portfolios: [], patterns: [], products: [],
  education: [], banners: [], pages: null, portfolioHero: null, portfolioProfile: null,
  headerContent: null, footerContent: null, contact: null,
});

/** Produce only public page fields; never place the full CMS document in browser code. */
export function createPortfolioPreviewContentFromDocument(document) {
  const source = document?.data && typeof document.data === "object" ? document.data : document;
  if (!source || typeof source !== "object") throw new Error("invalid_preview_content_source");
  const artists = (source.artists ?? []).filter((artist) => artist.status ? artist.status === "approved" : !artist.userId);
  const artistIds = new Set(artists.map((artist) => artist.id));
  const safeArtists = artists.map((artist) => scrub({
    id: artist.id, slug: artist.slug, name: artist.name, profession: artist.profession,
    bio: artist.bio, avatar: artist.avatar, cover: artist.cover, location: artist.location,
    social: artist.social, featured: artist.featured, tags: artist.tags,
    services: artist.services?.filter((service) => service.active !== false),
    acceptsCommissions: artist.acceptsCommissions, commissionNotice: artist.commissionNotice,
  }));
  const availableArtist = (id) => !id || artistIds.has(id);
  const portfolios = (source.portfolios ?? []).filter((item) =>
    (item.showcase === "site" || (item.showcase !== "artist" && item.draftStatus === undefined)) && isPublished(item) && availableArtist(item.artistId),
  ).map(scrub);
  const education = (source.education ?? []).filter((item) =>
    isPublished(item) && availableArtist(item.authorId),
  ).map(scrub);

  const preview = scrub({
    artists: safeArtists,
    categories: source.categories ?? [],
    portfolioCategories: source.portfolioCategories ?? [],
    portfolios,
    // Listing cards and trust ribbons only need these relations for enrichment.
    patterns: [],
    products: [],
    education,
    library: (source.library ?? []).filter((book) => book.published !== false && book.storageKey).map((book) => ({
      ...scrub(book),
      // Presence marker only; the model strips this before any client component receives it.
      storageKey: "preview-file-available",
    })),
    testimonials: source.testimonials ?? [],
    banners: source.banners ?? [],
    pages: source.pages ?? null,
    portfolioHero: source.portfolioHero ?? null,
    portfolioProfile: source.portfolioProfile ?? null,
    // Public-site chrome is required to keep preview navigation/logo/contact in parity.
    headerContent: source.headerContent ?? null,
    footerContent: source.footerContent ?? null,
    contact: source.contact ?? null,
    // Public route metadata is safe to ship; Vite remains noindex and read-only.
    seo: (source.seo ?? []).filter((entry) => ["/portfolio", "/academy", "/start"].includes(entry.path)).map(({ path, title, description }) => ({ path, title, description })),
  });
  // The marker indicates availability to the preview model without exposing the
  // underlying object-store key. Set it after the general private-key scrub.
  preview.library = (source.library ?? [])
    .filter((book) => book.published !== false && book.storageKey)
    .map((book) => ({ ...scrub(book), storageKey: "preview-file-available" }));
  return preview;
}

/** Read a local snapshot for ordinary preview builds; absent files fail closed to empty content. */
export function createPortfolioPreviewContent(sourcePath) {
  const candidates = sourcePath ? [sourcePath] : [
    path.join(root, "data/content.pre-vite-supabase.json"),
    path.join(root, "data/content.json"),
    path.join(root, "data/deploy-content.pre-vite-supabase.json"),
    path.join(root, "deploy/content.json"),
  ];
  const file = candidates.find((candidate) => fs.existsSync(candidate));
  if (!file) return emptyPreviewContent();
  return createPortfolioPreviewContentFromDocument(JSON.parse(fs.readFileSync(file, "utf8")));
}
