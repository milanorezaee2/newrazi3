/*
 * Admin PWA worker. Authentication and admin API responses must never be
 * cached by a service worker; with no fetch handler the browser uses the
 * network directly for every admin request.
 */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
