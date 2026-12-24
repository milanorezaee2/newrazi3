import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { phpBackendDevPlugin } from "./scripts/dev-php-plugin.mjs";
import { publicSeedPlugin } from "./scripts/public-seed-plugin.mjs";
import fs from "node:fs";
import path from "node:path";

const root = import.meta.dirname;
const srcDir = path.resolve(root, "src");
const adaptersDir = path.resolve(root, "src/vite/adapters");

/**
 * خروجی نهایی دقیقاً هم‌شکل با بستهٔ capital است: تنها همین هفت قلم در dist می‌ماند
 *   assets/ · fonts/ · images/ · videos/ · .htaccess · _redirects · index.html
 * هر چیز دیگری (api، admin، icons، sw.js، manifestها، صفحه‌های آفلاین، favicon، .user.ini)
 * از خروجی حذف می‌شود تا بستهٔ آپلود تمیز و سبک باشد.
 */
const KEEP_TOP_LEVEL = new Set([
  "assets",
  "fonts",
  "images",
  "videos",
  ".htaccess",
  "_redirects",
  "index.html",
  "robots.txt",
  "sitemap.xml",
]);

function capitalLayoutPlugin(): Plugin {
  return {
    name: "rosie-capital-layout",
    apply: "build",
    closeBundle() {
      const outDir = path.resolve(root, "dist");
      if (!fs.existsSync(outDir)) return;
      const removed: string[] = [];
      for (const entry of fs.readdirSync(outDir)) {
        if (KEEP_TOP_LEVEL.has(entry)) continue;
        fs.rmSync(path.join(outDir, entry), { recursive: true, force: true });
        removed.push(entry);
      }
      if (removed.length) {
        this.warn(`[dist] حذف شد تا ساختار مطابق capital بماند: ${removed.join(", ")}`);
      }
    },
  };
}

export default defineConfig({
  root,
  publicDir: path.resolve(root, "public"),
  appType: "spa",
  css: {
    postcss: {
      plugins: [],
    },
  },
  plugins: [react(), tailwindcss(), capitalLayoutPlugin(), phpBackendDevPlugin(), publicSeedPlugin()],
  define: {
    "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "production"),
    "process.env.NEXT_PUBLIC_BASE_PATH": '""',
    "process.env.NEXT_PUBLIC_SITE_URL": '"https://rosyatelier.com"',
    "process.env.ROSIE_ADMIN_BYPASS": "undefined",
    "process.env.ROSIE_STACKBLITZ": '"0"',
  },
  resolve: {
    alias: [
      { find: /^next\/link$/, replacement: path.join(adaptersDir, "next-link.tsx") },
      { find: /^next\/navigation$/, replacement: path.join(adaptersDir, "next-navigation.ts") },
      { find: /^next\/image$/, replacement: path.join(adaptersDir, "next-image.tsx") },
      { find: "@", replacement: srcDir },
    ],
  },
  build: {
    outDir: path.resolve(root, "dist"),
    emptyOutDir: true,
    target: "es2020",
    sourcemap: false,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
        /**
         * الگوی capital: بستهٔ عمومی به چانک‌های پایدار تقسیم می‌شود
         * (vendor-react / vendor-motion / vendor-hls / vendor-pdf / vendor-supabase)
         * تا کش مرورگر بین دیپلوی‌ها حفظ شود و پنل ادمین جدا بارگذاری شود.
         */
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/.test(id)) {
            return "vendor-react";
          }
          if (/[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils|motion)[\\/]/.test(id)) {
            return "vendor-motion";
          }
          if (/[\\/]node_modules[\\/]hls\.js[\\/]/.test(id)) return "vendor-hls";
          if (/[\\/]node_modules[\\/](pdf-lib|@pdf-lib|qrcode)[\\/]/.test(id)) return "vendor-pdf";
          if (/[\\/]node_modules[\\/]@supabase[\\/]/.test(id)) return "vendor-supabase";
          return "vendor";
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: Number(process.env.PORT) || 5173,
    allowedHosts: true,
    strictPort: false,
  },
  preview: {
    host: "0.0.0.0",
    port: Number(process.env.PORT) || 4173,
    allowedHosts: true,
  },
});
