import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("contact channels are one model, written by the panel and read by the site", () => {
  const model = read("src/lib/contact.ts");

  /* The networks the studio actually uses, chat and social kept apart. */
  assert.match(model, /export type ContactKind =/);
  for (const kind of ["whatsapp", "telegram", "eitaa", "bale", "rubika", "soroush", "instagram", "pinterest", "behance", "aparat", "email"]) {
    assert.ok(model.includes(`"${kind}"`), `${kind} is a channel kind`);
  }
  assert.match(model, /export function isChatKind/);
  assert.match(model, /export type ContactSettings =/);

  /* A handle is enough: the panel never demands a full URL. */
  assert.match(model, /https:\/\/wa\.me\/\$\{digits\}/, "whatsapp takes a number");
  assert.match(model, /https:\/\/t\.me\/\$\{handle\}/, "telegram takes a handle");
  assert.match(model, /https:\/\/instagram\.com\/\$\{handle\}/, "so does instagram");
  assert.match(model, /function normalisePhone/, "local numbers are normalised to a country code");

  /* Nothing renders until a channel is switched on AND has a destination. */
  assert.match(model, /export function isChannelLive/);
  assert.match(model, /channel\.enabled && channel\.value\.trim\(\)\.length > 0/);
});

test("the store always resolves contact settings, even on an older document", () => {
  const store = read("src/lib/data/store.ts");
  assert.match(store, /contact: resolveContact\(normalized\.contact\)/);
  assert.match(store, /function resolveContact\(saved: ContactSettings \| undefined\): ContactSettings \{/);
  assert.match(store, /if \(!saved \|\| !Array\.isArray\(saved\.channels\)\) return DEFAULT_CONTACT;/);
  /* An older document keeps the values typed in the panel but takes the new order. */
  assert.match(store, /const keepStoredOrder = \(saved\.version \?\? 1\) >= CONTACT_VERSION;/);
  assert.match(store, /order: keepStoredOrder \? stored\.order : channel\.order/);
});

test("the social strip hides itself until a slot is live, then draws real marks", () => {
  const bar = read("src/components/contact/SocialBar.tsx");

  assert.match(bar, /if \(!networks\.length\) return null;/);
  assert.match(bar, /resolveSocials\(contact\)\.filter\(isSocialLive\)/, "only the live slots");
  assert.match(bar, /socialHref\(row\)/, "each icon follows its own link");
  assert.match(bar, /rel=\{external \? "noreferrer noopener" : undefined\}/, "external links are safe");
  assert.match(bar, /ChannelIcon kind=\{row\.network\}/, "the network's own mark");
  assert.match(bar, /backdrop-blur/, "small glass buttons");
  assert.match(bar, /if \(!href\) return null;/, "a slot without a link draws nothing");
});

test("the social strip sits clear of the header, the strip and the mobile tab bar", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /\.social-bar \{/);
  assert.match(css, /inset-block-end: calc\(1\.25rem \+ env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /inset-inline-end: 1\.25rem/, "the start corner belongs to the header's controls");
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]{0,160}inset-block-end: calc\(4\.6rem \+ env\(safe-area-inset-bottom\)\)/, "above the tab bar on phones");
  assert.doesNotMatch(css, /\.contact-dock/, "the old dock's styles are gone");
});

test("the networks the studio is known on lead the list", () => {
  const model = read("src/lib/contact.ts");
  /* Instagram, YouTube, LinkedIn and the family come before messaging. */
  const order = [...model.matchAll(/id: "ch-([a-z]+)", kind: "([a-z]+)"/g)].map((match) => match[2]);
  for (const network of ["instagram", "youtube", "linkedin", "pinterest", "behance", "x", "aparat"]) {
    assert.ok(order.includes(network), `${network} is in the shipped list`);
  }
  assert.ok(order.indexOf("instagram") < order.indexOf("whatsapp"), "Instagram leads");
  assert.ok(order.indexOf("youtube") < order.indexOf("telegram"), "YouTube before Telegram");
  assert.ok(order.indexOf("linkedin") < order.indexOf("phone"), "LinkedIn before the phone row");
  assert.match(model, /export function sortChannels/);
  assert.match(model, /const KIND_WEIGHT: Record<ContactKind, number> = \{/, "one family order");
});

test("the panel has its own Social Media tab, in the sidebar and the mobile bar", () => {
  const app = read("src/components/admin/AdminApp.tsx");
  assert.match(app, /\| "contact"/, "the section exists in the panel's type");
  assert.match(app, /id: "contact",\s*\n\s*label: "Social Media"/, "it is a sidebar tab");
  assert.match(app, /\{section === "contact" && \(/, "and it renders its manager");
  assert.match(app, /<SocialMediaManager[\s\S]{0,220}onChange=\{\(contact\) => update\(\{ contact \}\)\}/, "it saves through the panel's own update");
  assert.doesNotMatch(app, /ContactManager/, "the old contact manager is gone");

  const mobile = read("src/components/admin/MobileAdminNav.tsx");
  assert.match(mobile, /id: "contact"/, "the phone bar reaches it too");

  const manager = read("src/components/admin/SocialMediaManager.tsx");
  assert.match(manager, /role="switch"/, "each network has a switch");
  assert.match(manager, /از ۱۰ فعال/, "and a live count out of ten");
  assert.match(manager, /پیش‌نمایش گوشهٔ سایت/, "with a preview of the glass strip");
});

test("a Netlify deploy builds, boots and says what it can do", () => {
  const config = read("netlify.toml");
  assert.match(config, /command = "node scripts\/netlify-build\.mjs"/);
  assert.match(config, /publish = "\.next"/, "the Next.js runtime plugin serves .next");
  assert.match(config, /package = "@netlify\/plugin-nextjs"/);
  assert.match(config, /AUTH_SECRET/, "the required secret is documented where it is used");

  /* The build script runs the Next build only: no standalone sync on Netlify. */
  const build = read("scripts/netlify-build.mjs");
  assert.match(build, /prepare-deploy\.mjs/, "the content snapshot is restored first");
  assert.doesNotMatch(build, /sync-standalone/, "the self-hosted sync is not part of a Netlify build");

  /* The Next config follows the host instead of being edited per deploy. */
  const next = read("next.config.ts");
  assert.match(next, /const onNetlify = process\.env\.NETLIFY === "true"/);
  assert.match(next, /distDir: onNetlify \? "\.next" : "dist\/\.next"/);

  /* Content baked at build time, instead of an empty seed. */
  const prepare = read("scripts/prepare-deploy.mjs");
  assert.match(prepare, /deploy\/content\.json/);
  const store = read("src/lib/data/store.ts");
  assert.match(store, /contentOverride\.readable\(\)/, "a read-only deploy still reads real content");
  assert.match(store, /export function storeWritable\(\): boolean/);
  assert.match(store, /if \(!storeWritable\(\)\) throw new Error\("store_read_only"\)/);

  /* Uploads tell the owner the truth instead of accepting a lost file. */
  const media = read("src/lib/media-storage.ts");
  assert.match(media, /export function mediaWritable\(\): boolean/);
  assert.match(media, /throw new Error\("media_read_only"\)/);

  /* The health endpoint reports a read-only deploy. */
  const health = read("src/app/api/health/route.ts");
  assert.match(health, /writable: storeWritable\(\)/);
  assert.match(health, /connect_upstash_to_save_edits/);
});

test("the footer's contact column comes from the same list", () => {
  const footer = read("src/components/layout/Footer.tsx");
  assert.match(footer, /liveChannels\(contact, "footer"\)/);
  assert.match(footer, /contact\?: ContactSettings/);
  const layout = read("src/app/[locale]/layout.tsx");
  assert.match(layout, /<SocialBar contact=\{site\.contact\} \/>/);
  assert.match(layout, /contact=\{site\.contact\}/);
  assert.doesNotMatch(layout, /ContactDock/, "the old chat dock is gone");
});
