#!/usr/bin/env node
/**
 * robots.txt + sitemap.xml را از محتوای زندهٔ Supabase می‌سازد.
 *
 *   npm run sitemap
 *
 * اگر متغیرهای محیطی تنظیم نباشند (یا شبکه در دسترس نباشد) فایل‌های موجود
 * دست نمی‌خورند و اسکریپت با پیام روشن خارج می‌شود — پس build هرگز به آن
 * وابسته نیست.
 */
import fs from "node:fs/promises";
import path from "node:path";

const SITE_URL = (process.env.VITE_SITE_URL || "https://rosyatelier.com").replace(/\/+$/, "");
const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";

const outDir = path.resolve(import.meta.dirname, "..", "public");

/** مسیرهای ثابت سایت */
const STATIC_PATHS = [
  { path: "/", priority: "1.0", changefreq: "weekly" },
  { path: "/portfolio", priority: "0.9", changefreq: "weekly" },
  { path: "/academy", priority: "0.9", changefreq: "weekly" },
  { path: "/start", priority: "0.6", changefreq: "monthly" },
];

function urlEntry(loc, changefreq, priority) {
  return [
    "  <url>",
    `    <loc>${SITE_URL}${loc}</loc>`,
    `    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>`,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    "  </url>",
  ].join("\n");
}

function sitemap(entries) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    "</urlset>",
    "",
  ].join("\n");
}

function robots() {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /admin/",
    "Disallow: /login",
    "Disallow: /signup",
    "",
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    "",
  ].join("\n");
}

async function readContent() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  const url = `${SUPABASE_URL}/rest/v1/rosie_content?id=eq.site&select=state_json`;
  const response = await fetch(url, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  if (!response.ok) throw new Error(`Supabase ${response.status}`);
  const rows = await response.json();
  return rows?.[0]?.state_json ?? null;
}

function slugOf(item) {
  return typeof item?.slug === "string" && item.slug.trim() ? item.slug.trim() : "";
}

async function main() {
  const content = await readContent().catch((error) => {
    console.warn(`[sitemap] محتوا خوانده نشد (${error.message}) — فایل‌های قبلی دست‌نخورده ماندند.`);
    return undefined;
  });
  if (content === undefined) return;

  const entries = STATIC_PATHS.map((item) => urlEntry(item.path, item.changefreq, item.priority));

  if (content) {
    for (const item of content.portfolios ?? []) {
      const slug = slugOf(item);
      if (slug) entries.push(urlEntry(`/portfolio/${slug}`, "monthly", "0.7"));
    }
    for (const item of content.education ?? []) {
      const slug = slugOf(item);
      if (slug) entries.push(urlEntry(`/academy/${slug}`, "monthly", "0.7"));
    }
    for (const category of content.portfolioCategories ?? []) {
      const slug = slugOf(category);
      if (slug) entries.push(urlEntry(`/portfolio/category/${slug}`, "monthly", "0.5"));
    }
  }

  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, "sitemap.xml"), sitemap(entries), "utf8");
  await fs.writeFile(path.join(outDir, "robots.txt"), robots(), "utf8");
  console.log(`[sitemap] ${entries.length} آدرس نوشته شد → public/sitemap.xml + public/robots.txt`);
}

await main();
