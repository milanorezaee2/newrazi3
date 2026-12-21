import { fileURLToPath } from "node:url";
import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createPortfolioPreviewContent } from "./scripts/migration/create-portfolio-preview-content.mjs";
import { readStagingPreviewContent, stagingSupabaseCredentials } from "./scripts/migration/read-staging-preview-content.mjs";
import { createViteApiRuntime } from "./scripts/migration/vite-api-runtime.mjs";
import { isContentPagePath, isKnownPreviewRoute } from "./migration/route-status.mjs";
import { legacyLocaleTarget } from "./migration/route-compat.mjs";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const previewContentVirtualId = "virtual:portfolio-preview-content";
const resolvedPreviewContentId = `\0${previewContentVirtualId}`;

async function loadPreviewSnapshot() {
  const source = process.env.VITE_PREVIEW_CONTENT_SOURCE;
  if (source === "staging") return readStagingPreviewContent();
  if (source) throw new Error("unsupported_vite_preview_content_source");
  return createPortfolioPreviewContent();
}

function configureStagingApiEnvironment() {
  const mode = process.env.VITE_API_MODE;
  if (mode && mode !== "staging") throw new Error("vite_api_mode_must_be_staging");
  if (mode !== "staging") return false;
  if (process.env.VITE_PREVIEW_CONTENT_SOURCE !== "staging") {
    throw new Error("vite_staging_api_requires_staging_content_source");
  }
  const staging = stagingSupabaseCredentials();
  process.env.SUPABASE_URL = staging.url;
  process.env.SUPABASE_SERVICE_ROLE_KEY = staging.key;
  process.env.SUPABASE_TARGET_ENV = "staging";
  process.env.SUPABASE_STAGING_PROJECT_REF = staging.projectRef;

  const stagingAuth = {
    AUTH_SECRET: process.env.STAGING_AUTH_SECRET,
    ADMIN_EMAIL: process.env.STAGING_ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.STAGING_ADMIN_PASSWORD,
    OWNER_EMAIL: process.env.STAGING_OWNER_EMAIL,
  };
  if (stagingAuth.AUTH_SECRET?.length && stagingAuth.AUTH_SECRET.length < 32) {
    throw new Error("Staging API mode requires a staging AUTH_SECRET of at least 32 characters.");
  }
  if (!stagingAuth.AUTH_SECRET?.trim() || !stagingAuth.ADMIN_EMAIL?.trim() || !stagingAuth.ADMIN_PASSWORD?.trim()) {
    throw new Error("Staging API mode requires STAGING_AUTH_SECRET, STAGING_ADMIN_EMAIL and STAGING_ADMIN_PASSWORD.");
  }

  // Never inherit credentials for production integrations into the Vite staging server.
  for (const key of [
    "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN",
    "RESEND_API_KEY", "SMTP_HOST", "SMTP_PASS", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER",
    "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI", "GOOGLE_ALLOW_SIGNUP",
    "MARKETPLACE_S3_ACCESS_KEY_ID", "MARKETPLACE_S3_BUCKET", "MARKETPLACE_S3_ENDPOINT",
    "MARKETPLACE_S3_REGION", "MARKETPLACE_S3_SECRET_ACCESS_KEY", "MARKETPLACE_S3_SESSION_TOKEN",
    "STRIPE_SECRET_KEY", "ZARINPAL_MERCHANT_ID", "TURN_SHARED_SECRET", "TURN_URLS",
    "ADMIN_PUSH_VAPID_PRIVATE_KEY", "ADMIN_PUSH_VAPID_PUBLIC_KEY", "ADMIN_PUSH_VAPID_SUBJECT",
    "MARKETPLACE_EMAIL_FROM", "MARKETPLACE_NOTIFY_ARTISTS", "MARKETPLACE_ARTIST_NOTIFY_EMAIL",
    "CLAMAV_HOST", "CLAMAV_PORT", "CLAMAV_SIGNATURE_VERSION",
    "ROSIE_ADMIN_BYPASS", "NEXT_PUBLIC_SITE_URL", "OWNER_EMAIL", "ADMIN_EMAIL", "ADMIN_PASSWORD", "AUTH_SECRET",
  ]) delete process.env[key];
  for (const [key, value] of Object.entries(stagingAuth)) {
    if (value?.trim()) process.env[key] = value.trim();
  }
  return true;
}

function previewPathname(url?: string) {
  if (!url) return "";
  try { return decodeURIComponent(new URL(url, "http://vite.local").pathname); }
  catch { return ""; }
}

function createPreviewContentPlugin(previewSnapshot: unknown) {
  return {
    name: "portfolio-preview-content",
    resolveId(source: string) {
      return source === previewContentVirtualId ? resolvedPreviewContentId : undefined;
    },
    load(id: string) {
      if (id !== resolvedPreviewContentId) return undefined;
      return `export default ${JSON.stringify(previewSnapshot)};`;
    },
  };
}

/** Keep API calls isolated and preserve real 404 status for unknown page routes. */
function createPreviewApiBlocker(previewSnapshot: unknown) {
  return {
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
          const html = readFileSync(path.join(projectRoot, "dist/migration/404.html"), "utf8");
          res.statusCode = 404;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(html);
          return;
        }
        if (isKnownPreviewRoute(pathname, previewSnapshot)) {
          const contentPath = legacyLocaleTarget(pathname) ?? pathname;
          const segments = contentPath.split("/").filter(Boolean);
          const output = path.join(projectRoot, "dist/migration", ...segments, "index.html");
          if (existsSync(output)) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.end(readFileSync(output, "utf8"));
            return;
          }
        }
        next();
      });
    },
  };
}

/**
 * Isolated Vite migration entry. The production Next.js app remains the default
 * dev/build/start target until every route and admin workflow passes parity.
 */
export default defineConfig(async () => {
  const stagingApiEnabled = configureStagingApiEnvironment();
  const previewSnapshot = await loadPreviewSnapshot();
  const apiRuntime = createViteApiRuntime({ projectRoot, enabled: stagingApiEnabled });
  return {
    root: path.join(projectRoot, "migration"),
    publicDir: path.join(projectRoot, "public"),
    plugins: [createPreviewContentPlugin(previewSnapshot), apiRuntime, createPreviewApiBlocker(previewSnapshot), react(), tailwindcss()],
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
        { find: "next/server", replacement: path.join(projectRoot, "src/server/next-server-compat.ts") },
        { find: "next/headers", replacement: path.join(projectRoot, "src/server/next-headers-compat.ts") },
        { find: "server-only", replacement: path.join(projectRoot, "src/server/server-only.ts") },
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
  };
});
