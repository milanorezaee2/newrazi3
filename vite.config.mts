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

function copyRecursive(src: string, dest: string) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

/**
 * پس از ساخت استاتیک Vite، پوشهٔ کامل بک‌اند بومی PHP + MySQL و فایل‌های تنظیمات Apache سی‌پنل
 * را داخل dist قرار می‌دهد تا کل پوشهٔ dist یک بستهٔ آماده برای public_html باشد.
 */
function cpanelBackendPlugin(): Plugin {
  return {
    name: "rosie-cpanel-backend",
    apply: "build",
    closeBundle() {
      const outDir = path.resolve(root, "dist");
      fs.mkdirSync(outDir, { recursive: true });
      copyRecursive(path.resolve(root, "api"), path.join(outDir, "api"));
      for (const name of [".htaccess", ".user.ini", "favicon.ico"]) {
        const from = path.join(root, "public", name);
        if (fs.existsSync(from)) fs.copyFileSync(from, path.join(outDir, name));
      }
      // پوشهٔ ذخیره‌سازی خصوصی آماده برای مجوز نوشتن — با .htaccess کاملاً قفل شده است.
      const storageDir = path.join(outDir, "api", "storage");
      fs.mkdirSync(path.join(storageDir, "objects", "private", "library"), { recursive: true });
      fs.mkdirSync(path.join(storageDir, "objects", "private", "academy", "videos"), { recursive: true });
      fs.mkdirSync(path.join(storageDir, "objects", "public", "media"), { recursive: true });
      fs.writeFileSync(path.join(storageDir, ".htaccess"), "Require all denied\n<IfModule !mod_authz_core.c>\nOrder allow,deny\nDeny from all\n</IfModule>\n");
      fs.writeFileSync(path.join(storageDir, "index.html"), "");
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
  plugins: [react(), tailwindcss(), cpanelBackendPlugin(), phpBackendDevPlugin(), publicSeedPlugin()],
  define: {
    "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "production"),
    "process.env.NEXT_PUBLIC_BASE_PATH": '""',
    "process.env.NEXT_PUBLIC_SITE_URL": '"https://rosieatelier.com"',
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
