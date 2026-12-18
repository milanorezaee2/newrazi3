/**
 * ── Contact & social channels ────────────────────────────────────────────────
 *
 * One small, self-describing model for everything the visitor can reach the
 * studio through: the floating chat dock on the site and the social row it
 * opens, the footer's links, and the «ارتباط با ما» tab in the panel.
 *
 * The panel writes the list; the site reads it through the site content, so
 * nothing is hard-coded in a component and no environment variable is needed.
 */

export type ContactKind =
  /* Chat — a message that opens a conversation. */
  | "whatsapp"
  | "telegram"
  | "eitaa"
  | "bale"
  | "rubika"
  | "soroush"
  | "sms"
  | "phone"
  /* Social — a profile. */
  | "instagram"
  | "youtube"
  | "pinterest"
  | "linkedin"
  | "facebook"
  | "behance"
  | "x"
  | "aparat"
  | "email"
  | "website";

export type ContactChannel = {
  id: string;
  kind: ContactKind;
  /** Human label, Persian by default («واتساپ»). */
  label: string;
  /**
   * Where the channel points:
   *   · full URL — used as-is;
   *   · email address — becomes mailto:;
   *   · anything else — treated as a handle or phone number and resolved by
   *     `channelHref` for the given kind (wa.me, t.me, +98…, tel:…).
   */
  value: string;
  /** Shown in the dock and the panel; off means saved but invisible. */
  enabled: boolean;
  /** Secondary line in the panel/dock (a working hours note, a username). */
  note?: string;
  /** Place in the dock. Ascending. */
  order: number;
  /** Which surface it appears on. `both` is the default. */
  showIn: "chat" | "social" | "both";
};

/**
 * ── شبکه‌های اجتماعی، در ده خانه ────────────────────────────────────────────
 *
 * The one place the owner turns the studio's social presence on: ten fixed
 * slots, each with a real network mark, a link and a switch. A slot is on the
 * site only when it is switched on *and* has a link — so no dead icon is ever
 * published, and the studio can show anywhere between zero and ten.
 */
export type SocialNetwork =
  | "whatsapp"
  | "telegram"
  | "instagram"
  | "youtube"
  | "linkedin"
  | "facebook"
  | "pinterest"
  | "x"
  | "aparat"
  | "website";

export type SocialLink = {
  /** One of the ten slots; also its stable id. */
  network: SocialNetwork;
  /** The address the visitor is sent to — a full URL or a handle. */
  value: string;
  /** On the site. Off keeps the link saved but invisible. */
  enabled: boolean;
  /** Optional label override; the network's own name is the default. */
  label?: string;
  /** Place in the row; ascending. */
  order: number;
};

export type ContactSettings = {
  /**
   * The shape of the settings document. When a newer build changes the shipped
   * list — its order, its default labels — a document saved under an older
   * version takes the new order while keeping every value the owner typed.
   */
  version?: number;
  /** The floating dock on the site. */
  dockEnabled: boolean;
  /** One line above the dock's list. */
  dockTitle: string;
  /** Heading over the network marks. */
  networksTitle?: string;
  /** Heading over the conversation rows. */
  chatsTitle?: string;
  /** Shown after the dock title, a quiet helper. */
  dockHint?: string;
  /** Greeting message for chat channels that support a pre-filled text. */
  defaultMessage?: string;
  /** The footer row. */
  footerEnabled: boolean;
  channels: ContactChannel[];
  /** The ten social slots shown in the dock and the footer. */
  socials?: SocialLink[];
};

/** The ten slots, in the order the panel lists them. */
export const SOCIAL_NETWORKS: { network: SocialNetwork; label: string; placeholder: string }[] = [
  { network: "whatsapp", label: "واتساپ", placeholder: "۰۹۱۲۳۴۵۶۷۸۹ یا لینک wa.me" },
  { network: "telegram", label: "تلگرام", placeholder: "username یا لینک t.me" },
  { network: "instagram", label: "اینستاگرام", placeholder: "username" },
  { network: "youtube", label: "یوتیوب", placeholder: "username یا لینک کانال" },
  { network: "linkedin", label: "لینکدین", placeholder: "username یا in/…" },
  { network: "facebook", label: "فیسبوک", placeholder: "username یا لینک صفحه" },
  { network: "pinterest", label: "پینترست", placeholder: "username" },
  { network: "x", label: "ایکس (توییتر)", placeholder: "username" },
  { network: "aparat", label: "آپارات", placeholder: "username" },
  { network: "website", label: "وب‌سایت", placeholder: "example.com" },
];

export const DEFAULT_SOCIALS: SocialLink[] = SOCIAL_NETWORKS.map((entry, index) => ({
  network: entry.network,
  value: "",
  /* Nothing is published until the owner fills a link. */
  enabled: false,
  order: (index + 1) * 10,
}));

/** The ten slots in the owner's order, including any a saved document lacks. */
export function resolveSocials(contact?: ContactSettings | null): SocialLink[] {
  const saved = contact?.socials ?? [];
  return SOCIAL_NETWORKS.map((entry, index) => {
    const match = saved.find((row) => row.network === entry.network);
    return {
      network: entry.network,
      value: match?.value ?? "",
      enabled: match?.enabled ?? false,
      ...(match?.label ? { label: match.label } : {}),
      order: match?.order ?? (index + 1) * 10,
    };
  }).sort((a, b) => a.order - b.order);
}

/** A slot shows on the site only when it is switched on and has a link. */
export function isSocialLive(row: SocialLink): boolean {
  return row.enabled && row.value.trim().length > 0;
}

/** A social slot resolved to a real link. */
export function socialHref(row: SocialLink): string {
  return channelHref({ id: `social-${row.network}`, kind: row.network, label: "", value: row.value, enabled: true, order: 0, showIn: "social" });
}

/** What the studio ships with: real, useful channels, minus placeholders. */
export const CONTACT_VERSION = 3;

export const DEFAULT_CONTACT: ContactSettings = {
  version: CONTACT_VERSION,
  dockEnabled: true,
  dockTitle: "شبکه‌های آتلیه",
  networksTitle: "شبکه‌های اجتماعی",
  chatsTitle: "گفت‌وگو",
  dockHint: "ما را دنبال کنید یا مستقیم پیام بدهید",
  defaultMessage: "سلام، دربارهٔ کارهای آتلیه سؤال داشتم.",
  footerEnabled: true,
  socials: DEFAULT_SOCIALS,
  /*
   * The networks the studio is actually known on come first — Instagram,
   * WhatsApp, Telegram, YouTube, LinkedIn — then the rest of the family, then
   * the Iranian messengers, then the plain ways to reach a person. All of them
   * are off until the owner fills a handle in the panel, so the dock never
   * shows a link that goes nowhere.
   */
  channels: [
    { id: "ch-instagram", kind: "instagram", label: "اینستاگرام", value: "", enabled: false, order: 10, showIn: "both" },
    { id: "ch-youtube", kind: "youtube", label: "یوتیوب", value: "", enabled: false, order: 20, showIn: "both" },
    { id: "ch-linkedin", kind: "linkedin", label: "لینکدین", value: "", enabled: false, order: 30, showIn: "both" },
    { id: "ch-pinterest", kind: "pinterest", label: "پینترست", value: "", enabled: false, order: 40, showIn: "both" },
    { id: "ch-behance", kind: "behance", label: "بیهنس", value: "", enabled: false, order: 50, showIn: "both" },
    { id: "ch-x", kind: "x", label: "ایکس", value: "", enabled: false, order: 60, showIn: "both" },
    { id: "ch-aparat", kind: "aparat", label: "آپارات", value: "", enabled: false, order: 70, showIn: "both" },
    { id: "ch-website", kind: "website", label: "وب‌سایت", value: "", enabled: false, order: 80, showIn: "both" },
    { id: "ch-whatsapp", kind: "whatsapp", label: "واتساپ", value: "", enabled: false, order: 90, showIn: "both" },
    { id: "ch-telegram", kind: "telegram", label: "تلگرام", value: "", enabled: false, order: 100, showIn: "both" },
    { id: "ch-email", kind: "email", label: "ایمیل", value: "hello@rosieatelier.com", enabled: true, order: 110, showIn: "both" },
    { id: "ch-eitaa", kind: "eitaa", label: "ایتا", value: "", enabled: false, order: 120, showIn: "both" },
    { id: "ch-bale", kind: "bale", label: "بله", value: "", enabled: false, order: 130, showIn: "both" },
    { id: "ch-rubika", kind: "rubika", label: "روبیکا", value: "", enabled: false, order: 140, showIn: "both" },
    { id: "ch-soroush", kind: "soroush", label: "سروش", value: "", enabled: false, order: 150, showIn: "both" },
    { id: "ch-sms", kind: "sms", label: "پیامک", value: "", enabled: false, order: 160, showIn: "both" },
    { id: "ch-phone", kind: "phone", label: "تماس", value: "", enabled: false, order: 170, showIn: "both" },
  ],
};

export const CHAT_KINDS: ContactKind[] = ["whatsapp", "telegram", "eitaa", "bale", "rubika", "soroush", "sms", "phone"];

export function isChatKind(kind: ContactKind): boolean {
  return CHAT_KINDS.includes(kind);
}

/**
 * The order the dock stacks its list in: the networks the studio is known on
 * first (Instagram, YouTube and the rest), then messaging, then the plain ways
 * to call or write. The owner can still reorder inside the panel.
 */
const KIND_WEIGHT: Record<ContactKind, number> = {
  instagram: 10, youtube: 11, linkedin: 12, pinterest: 13, behance: 14, x: 15, aparat: 16, website: 17, facebook: 18,
  whatsapp: 30, telegram: 31, eitaa: 32, bale: 33, rubika: 34, soroush: 35,
  email: 50, sms: 51, phone: 52,
};

export function sortChannels(channels: ContactChannel[]): ContactChannel[] {
  return [...channels].sort((a, b) => {
    const byOrder = (a.order ?? 0) - (b.order ?? 0);
    /* Two channels at the same slot fall back to the family order. */
    return byOrder !== 0 ? byOrder : (KIND_WEIGHT[a.kind] ?? 99) - (KIND_WEIGHT[b.kind] ?? 99);
  });
}

/** A channel is usable only if it is switched on and has a destination. */
export function isChannelLive(channel: ContactChannel): boolean {
  return channel.enabled && channel.value.trim().length > 0;
}

const trimSlash = (value: string) => value.replace(/^\/+|\/+$/g, "");

/**
 * Resolve a channel to a link the browser can follow.
 *
 * Handles are accepted for every network — the panel does not make the owner
 * paste a full URL — and phone numbers are normalised to international form
 * for WhatsApp and to tel:/sms: for the rest.
 */
export function channelHref(channel: ContactChannel, message?: string): string {
  const raw = channel.value.trim();
  if (!raw) return "";
  if (/^(https?:|mailto:|tel:|sms:)/i.test(raw)) return raw;

  const handle = trimSlash(raw.replace(/^@/, ""));
  const text = message?.trim();

  switch (channel.kind) {
    case "email":
      return `mailto:${raw}`;
    case "phone": {
      const digits = raw.replace(/[^\d+]/g, "");
      return `tel:${digits}`;
    }
    case "sms": {
      const digits = raw.replace(/[^\d+]/g, "");
      return `sms:${digits}`;
    }
    case "whatsapp": {
      const digits = normalisePhone(raw);
      const query = text ? `?text=${encodeURIComponent(text)}` : "";
      return `https://wa.me/${digits}${query}`;
    }
    case "telegram":
      return text
        ? `https://t.me/${handle}?text=${encodeURIComponent(text)}`
        : `https://t.me/${handle}`;
    case "eitaa":
      return `https://eitaa.com/${handle}`;
    case "bale":
      return `https://ble.ir/${handle}`;
    case "rubika":
      return `https://rubika.ir/${handle}`;
    case "soroush":
      return `https://splus.ir/${handle}`;
    case "instagram":
      return `https://instagram.com/${handle}`;
    case "youtube":
      return /^([\w-]+)$/.test(handle) ? `https://youtube.com/@${handle}` : `https://youtube.com/${handle}`;
    case "pinterest":
      return `https://pinterest.com/${handle}`;
    case "facebook":
      return handle.includes("facebook.com") ? `https://${handle.replace(/^https?:\/\//, "")}` : `https://facebook.com/${handle}`;
    case "linkedin":
      return handle.startsWith("in/") || handle.startsWith("company/")
        ? `https://linkedin.com/${handle}`
        : `https://linkedin.com/in/${handle}`;
    case "behance":
      return `https://behance.net/${handle}`;
    case "aparat":
      return `https://aparat.com/${handle}`;
    case "x":
      return `https://x.com/${handle}`;
    case "website":
      return `https://${handle}`;
    default:
      return raw;
  }
}

/** Iran's numbers are pasted with a leading zero; wa.me wants the country code. */
function normalisePhone(input: string): string {
  const digits = input.replace(/[^\d]/g, "");
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `98${digits.slice(1)}`;
  return digits;
}

/** The channels a surface should draw, in the owner's order. */
export function liveChannels(
  settings: ContactSettings | undefined,
  surface: "all" | "chat" | "social" | "footer",
): ContactChannel[] {
  const source = settings ?? DEFAULT_CONTACT;
  return sortChannels(source.channels)
    .filter((channel) => channel.enabled && channel.value.trim().length > 0)
    .filter((channel) => {
      const scope = channel.showIn ?? "both";
      if (surface === "all") return true;
      if (surface === "footer") return source.footerEnabled && (scope === "both" || scope === "social" || scope === "chat");
      return scope === "both" || scope === surface;
    });
}
