/*
 * Service worker سایت عمومی (نسخهٔ ثابت — بدون بک‌اند).
 *
 * قاعده‌ها:
 *  - صفحه‌های عادی: اول شبکه، اگر قطع بود همان پوستهٔ کش‌شده برمی‌گردد.
 *  - دارایی‌های ثابت (js/css/فونت/عکس/ویدیو): اول کش، بعد شبکه.
 *  - مسیرهای /admin، /api و هر درخواست غیر GET هرگز کش نمی‌شوند.
 *
 * فایل داخل assets/pwa است تا ساختار خروجی همان هفت قلم capital بماند؛
 * دامنهٔ scoped با هدر Service-Worker-Allowed در .htaccess باز می‌شود.
 */
const CACHE_NAME = "rosy-public-v1";
const SHELL = ["/", "/index.html", "/assets/pwa/manifest.webmanifest"];
const ASSET_PATTERN = /\.(?:js|css|woff2?|ttf|png|jpe?g|webp|avif|svg|gif|mp4|webm)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith("rosy-public-") && key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheableAsset(url) {
  return ASSET_PATTERN.test(url.pathname);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/admin") || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match("/index.html").then((hit) => hit || caches.match("/"))),
    );
    return;
  }

  if (!isCacheableAsset(url)) return;

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      });
    }),
  );
});
