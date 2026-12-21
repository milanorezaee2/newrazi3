import { fileURLToPath } from "node:url";
import path from "node:path";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createPortfolioPreviewContent } from "./scripts/migration/create-portfolio-preview-content.mjs";
import { isContentPagePath, isKnownPreviewRoute } from "./migration/route-status.mjs";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const previewContentVirtualId = "virtual:portfolio-preview-content";
const resolvedPreviewContentId = `\0${previewContentVirtualId}`;
const previewSnapshot = createPortfolioPreviewContent();
const portfolioPreviewContent = {
  name: "portfolio-preview-content",
  resolveId(source: string) {
    return source === previewContentVirtualId ? resolvedPreviewContentId : undefined;
  },
  load(id: string) {
    if (id !== resolvedPreviewContentId) return undefined;
    return `export default ${JSON.stringify(previewSnapshot)};`;
  },
};

function previewPathname(url?: string) {
  if (!url) return "";
  try { return decodeURIComponent(new URL(url, "http://vite.local").pathname); }
  catch { return ""; }
}

/** Keep API calls isolated and preserve real 404 status for unknown page routes. */
const previewApiBlocker = {
  name: "preview-api-blocker",
  configureServer(server: import("vite").ViteDevServer) {
    server.middlewares.use(async (req, res, next) => {
      const pathname = previewPathname(req.url);
      if (/^\/api(?:\/|$)/.test(pathname)) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ error: "preview_api_disabled" }));
        return;
      }
      if (isContentPagePath(pathname) && !isKnownPreviewRoute(pathname, previewSnapshot)) {
        const template = readFileSync(path.join(projectRoot, "migration/index.html"), "utf8");
        const html = await server.transformIndexHtml(pathname, template);
        res.statusCode = 404;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(html);
        return;
      }
      next();
    });
  },
  configurePreviewServer(server: import("vite").PreviewServer) {
    server.middlewares.use((req, res, next) => {
      const pathname = previewPathname(req.url);
      if (/^\/api(?:\/|$)/.test(pathname)) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ error: "preview_api_disabled" }));
        return;
      }
      if (isContentPagePath(pathname) && !isKnownPreviewRoute(pathname, previewSnapshot)) {
        const html = readFileSync(path.join(projectRoot, "dist/migration/index.html"), "utf8");
        res.statusCode = 404;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(html);
        return;
      }
      next();
    });
  },
};

/**
 * Isolated Vite migration entry. The production Next.js app remains the default
 * dev/build/start target until every route and admin workflow passes parity.
 */
export default defineConfig({
  root: path.join(projectRoot, "migration"),
  publicDir: path.join(projectRoot, "public"),
  plugins: [portfolioPreviewContent, previewApiBlocker, react(), tailwindcss()],
  css: {
    /* Tailwind's Vite plugin handles v4; do not load the legacy Next/PostCSS config. */
    postcss: { plugins: [] },
  },
  resolve: {
    alias: [
      { find: "@", replacement: path.join(projectRoot, "src") },
      { find: "next/link", replacement: path.join(projectRoot, "migration/next-link.tsx") },
      { find: "next/navigation", replacement: path.join(projectRoot, "migration/next-navigation.ts") },
      { find: "next/image", replacement: path.join(projectRoot, "migration/next-image.tsx") },
    ],
  },
  server: {
    host: "0.0.0.0",
    port: 4173,
    strictPort: true,
    allowedHosts: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 4174,
    strictPort: true,
    allowedHosts: true,
  },
  build: {
    outDir: path.join(projectRoot, "dist/migration"),
    emptyOutDir: false,
    sourcemap: true,
  },
});
